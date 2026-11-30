# Luồng Nghiệp Vụ, Quy Tắc & Wireframe: F-BUS (`docs/ba/02-flows.md`)

> Tài liệu chuẩn hóa từ [01-brief.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/01-brief.md). Tất cả quy tắc thời gian sử dụng múi giờ **`Asia/Ho_Chi_Minh` (`UTC+7`)**, lưu DB dạng `TIMESTAMPTZ`.

---

## 1. Luồng Nghiệp Vụ Chính (Happy Path Flows)

### Flow 1: Đăng ký OTP (SV) & Đăng nhập Mật khẩu (`STUDENT` / `COORDINATOR` / `ADMIN`)
1. **Đăng ký Sinh viên (`/login` tab Đăng ký):** SV nhập `MSSV`, `Email`, `Họ tên`, `Mật khẩu` → bấm **"Gửi mã OTP"**. System kiểm tra `MSSV` & `Email` chưa tồn tại (khóa `1 MSSV ↔ 1 Email`), kiểm tra cooldown 60 giây → gửi OTP 6 số qua Gmail SMTP → SV nhập OTP → kích hoạt tài khoản (`email_verified = true`) và cấp JWT Bearer token.
2. **Đăng nhập (`/login` tab Đăng nhập):** SV / ĐPV / Admin nhập `MSSV hoặc Email` + `Mật khẩu` → bấm **"Đăng nhập"**.
3. **System** kiểm tra `email_verified = true`, `is_active = true`, và đối chiếu BCrypt password → cấp JWT Bearer token (`Authorization: Bearer`) → điều hướng đúng trang theo role (`/trips`, `/coordinator`, `/admin`). *(Tài khoản ĐPV do Admin tạo kèm mật khẩu ban đầu).*

### Flow 2: Mua / Gia hạn Thẻ tháng qua PayOS (`STUDENT`)
1. **Student** vào `/pass` → bấm **"Mua / Gia hạn Thẻ tháng (30 ngày)"** (button disable).
2. **System** hủy giao dịch `PENDING` cũ (nếu có) cả trong DB và qua API PayOS → tạo `order_code` mới duy nhất → gọi PayOS Create Payment Link → trả về QR thanh toán & `checkout_url` → màn hình mở modal QR + **tự động polling trạng thái 3 giây/lần**.
3. **Student** quét QR chuyển khoản trên app ngân hàng.
4. **System** nhận PayOS Webhook (hoặc từ API polling PayOS `GET /v2/payment-requests/{orderCode}`) → chạy transaction **idempotent** kiểm tra `status = 'PENDING'` → cập nhật `PAID`, cộng `+30 ngày` (tính từ `NOW()` nếu chưa có/hết hạn, hoặc cộng dồn từ `valid_until` cũ nếu còn hạn) → hiển thị trạng thái **"Thẻ đang hoạt động"**.

### Flow 3: Tra cứu chuyến & Đặt chỗ Atomic (`STUDENT`)
1. **Student** vào `/trips`, lọc theo `Ngày chạy` (`YYYY-MM-DD`, UTC+7) và `Điểm đón` → xem danh sách chuyến (`Giờ chạy`, `Sức chứa`, `Còn trống`, `Đang chờ`, `Trạng thái`).
2. **Student** bấm **"Đặt chỗ"** (button disable ngay).
3. **System** mở **Database Transaction**:
   - Kiểm tra SV không bị khóa Strike (`locked_until IS NULL OR locked_until < NOW()`).
   - Kiểm tra có Thẻ tháng còn hạn (`valid_until >= trip.departure_time`).
   - Khóa dòng chuyến: `SELECT * FROM trips WHERE id = $1 FOR UPDATE`.
   - Kiểm tra `trip.status = 'OPEN'` và `trip.departure_time > NOW()`.
   - Kiểm tra chưa có vé active trên chuyến này, tổng số lần hủy trước đó trên chuyến này `< 2`, và không có vé `CONFIRMED`/`WAITLISTED` nào khác cùng ngày lệch `< 60 phút`.
   - Đếm `confirmed_count` hiện tại của chuyến:
     - Sinh mã vé duy nhất `ticket_code` (`FBUS-XXXX`) cho mọi lượt đăng ký (cả `CONFIRMED` và `WAITLISTED`).
     - Nếu `confirmed_count < trip.capacity`: tạo vé `CONFIRMED`.
     - Nếu `confirmed_count >= trip.capacity`: tăng `trip.waitlist_seq_counter + 1`, tạo vé `WAITLISTED` với `waitlist_seq` mới.
   - Commit transaction → trả kết quả vé ("Đã có chỗ" hoặc "Đang chờ #N") kèm mã QR.

### Flow 4: Hủy vé & Tự động đôn hàng chờ (`STUDENT`)
1. **Student** vào `/my-tickets` → bấm **"Hủy vé"** trên vé `CONFIRMED` hoặc `WAITLISTED` → xác nhận modal (button disable).
2. **System** mở **Database Transaction**:
   - Khóa dòng vé đang hủy: `SELECT * FROM reservations WHERE id = $1 AND user_id = $2 FOR UPDATE`.
   - Xác nhận trạng thái hiện tại là `CONFIRMED` hoặc `WAITLISTED` (chống bấm đúp / tab thứ 2 đôn 2 lần).
   - Khóa dòng chuyến: `SELECT * FROM trips WHERE id = $1 FOR UPDATE` (`trip.status = 'OPEN'`).
   - Kiểm tra mốc `T - 30 phút`: nếu là vé `CONFIRMED` và `NOW() > trip.departure_time - 30 phút` → cộng `+1 Strike` cho SV (đủ 3 Strike bị khóa quyền đặt chỗ online trong vòng 7 ngày).
   - Cập nhật vé thành `CANCELLED`, ghi `cancelled_at = NOW()`.
   - **Nếu vé vừa hủy là `CONFIRMED`** và chuyến **chưa vào khung giờ Boarding** (`NOW() < trip.departure_time - 15 phút` và `trip.boarding_opened_at IS NULL`): tìm 1 vé `WAITLISTED` có `waitlist_seq` nhỏ nhất (`ORDER BY waitlist_seq ASC LIMIT 1 FOR UPDATE`) → chuyển vé đó thành `CONFIRMED` (giữ nguyên `ticket_code` & QR đã cấp), tạo Notification In-app + gửi Email SMTP báo **"Bạn đã được đôn lên Có chỗ!"**. *(Nếu đã vào giờ Boarding tại bến, dừng đôn online tự động để nhường ghế trống trực tiếp cho ĐPV vớt người đang có mặt tại bến).*

### Flow 5: Quản lý chuyến & Nhắc lịch (`COORDINATOR`)
1. **Tạo chuyến:** ĐPV vào `/coordinator/trips` → chọn `Điểm đón` và `Điểm đến` từ danh mục **Địa điểm chuẩn (`locations`)**, `Ngày/Giờ chạy (> NOW())`, `Sức chứa` → lưu (`status = 'OPEN'`), ghi `Audit Log`.
2. **Sửa chuyến:** ĐPV chỉnh `Giờ chạy` / `Sức chứa` (bắt buộc nhập `Lý do`) → nếu giảm sức chứa `< occupied_count (CONFIRMED + BOARDED)` thì chặn cứng; nếu tăng sức chứa thêm `delta` (và chưa vào Boarding) thì tự đôn tối đa `delta` người đầu hàng chờ; nếu đã có người `BOARDED` thì khóa sửa `Điểm đón/Điểm đến` & `Sức chứa` → ghi `Audit Log` + gửi In-app & Email đổi lịch (kèm cảnh báo nếu phát hiện trùng lịch chuyến khác của SV).
3. **Hủy chuyến:** ĐPV bấm **"Hủy chuyến"** (chỉ khi `OPEN`, nhập `Lý do` + xác nhận) → chuyển toàn bộ vé `CONFIRMED`/`WAITLISTED` thành `CANCELLED` (không tính Strike), ghi `Audit Log`, phát thông báo đồng loạt.
4. **Trigger mốc thời gian (`T - 60p` & `T - 30p`):** Job định kỳ (và nút **"Giả lập mốc T-60p / T-30p"** trên giao diện demo):
   - Tại `T - 60p`: gửi thông báo cho toàn bộ vé `WAITLISTED` nhắc cân nhắc phương án dự phòng hoặc ra bến chờ vớt.
   - Tại `T - 30p`: gửi thông báo nhắc giờ đón cho toàn bộ vé `CONFIRMED`.

### Flow 6: Điểm danh lên xe, No-show, Vớt khách & Xuất bến (`COORDINATOR`)
1. **Mở Boarding (`/coordinator/trips/[id]/boarding`):** Hiển thị 2 danh sách tách biệt (**Đã có chỗ** | **Hàng chờ**) + thanh đối chiếu `Đã lên xe / Đã có chỗ / Sức chứa` + khung quét QR camera (`html5-qrcode`) + ô tìm nhanh `MSSV / Mã vé`.
2. **Quét QR / Điểm danh vé `CONFIRMED`:** ĐPV quét QR hoặc bấm **"Lên xe"** → BE kiểm tra `ticket.trip_id === tripId` và `ticket.status === 'CONFIRMED'` → chuyển `BOARDED`, cập nhật thanh đối chiếu.
3. **Xử lý `NO_SHOW` (`T - 15p` trở đi hoặc bật nút Demo Boarding):** ĐPV tick **`NO_SHOW`** cho SV chưa tới (`+1 Strike`, giải phóng 1 ghế trống thực tế). Nếu SV chạy tới kịp khi xe **vẫn còn ghế trống**, ĐPV bấm **"Hoàn tác No-show"** về `BOARDED` và trừ lại 1 Strike.
4. **Vớt khách tại bến khi `Ghế trống thực tế > 0` (Không gọi tên tìm người):**
   - *Vớt Waitlist qua Quét QR / Nhập MSSV tại cửa xe:* Sinh viên có vé `WAITLISTED` tự bước tới cửa xe giơ mã QR (hoặc đọc MSSV/Mã vé). ĐPV quét chung trên máy quét Boarding → BE kiểm tra đang trong giờ Boarding (`>= T - 15p` hoặc `boarding_opened_at IS NOT NULL`) và `Ghế trống thực tế > 0` → chuyển thẳng vé đó thành `BOARDED` (`entry_type = 'BOOKED'`), đồng thời **giữ nguyên trạng thái `WAITLISTED` cho những người khác** (nếu còn ghế trống thứ 2, người chờ tiếp theo tới vẫn quét lên được). Nếu hết ghế trống → máy quét báo đỏ từ chối.
   - *Đón Walk-in:* Khi không còn người hàng chờ đứng đợi ở cửa xe và vẫn còn ghế trống, ĐPV nhập `MSSV` vào ô **"Đón khách vãng lai (Walk-in)"** → BE kiểm tra có Thẻ tháng còn hạn (`valid_until >= trip.departure_time`), không trùng giờ chuyến khác & còn ghế trống → tạo vé `BOARDED` (`entry_type = 'WALK_IN'`).
5. **Chốt xuất bến:** ĐPV bấm **"Xe đã xuất bến (`DEPARTED`)"** → khóa chuyến sang `DEPARTED`; tự động chốt các vé `CONFIRMED` còn sót thành `NO_SHOW` (`+1 Strike`) và các vé `WAITLISTED` còn lại thành `EXPIRED`.

### Flow 7: Quản trị hệ thống & Xử lý đơn xin mở khóa (`/admin` — `ADMIN` & `STUDENT`)
1. Quản lý danh mục **Điểm đón chuẩn** (Thêm/Sửa/Ẩn điểm đón + link Maps tĩnh).
2. Tạo/Khóa tài khoản **Điều phối viên**.
3. Xem **Đối soát giao dịch PayOS** & lịch sử Thẻ tháng.
4. **Khiếu nại mở khóa Strike:** Khi SV bị khóa (`locked_until > NOW()`), banner đỏ trên `/trips` hiển thị form **"Gửi yêu cầu mở khóa (Lý do)"** (tối đa 1 đơn `PENDING`/đợt khóa). Trên `/admin`, Admin xem lý do và bấm **[Duyệt mở khóa]** (`locked_until = NULL`, `strike_count = 0`) hoặc **[Từ chối]** (kèm lý do) → hệ thống ghi `Audit Log` và gửi thông báo cho SV.
5. Xem **Audit Log** toàn bộ thay đổi chuyến & cấu hình tham số (`T-60`, `T-30`, `T-15`, `Giá thẻ`, `Số Strike`).

---

## 2. Quy Tắc Nghiệp Vụ & Vòng Đời Vé (Business Rules & State Machine)

### Vòng đời Trạng thái Vé (`Reservation.status`)
```mermaid
stateDiagram-v2
    [*] --> CONFIRMED: "Còn ghế (FOR UPDATE)"
    [*] --> WAITLISTED: "Hết ghế (waitlist_seq)"
    [*] --> BOARDED: "Vớt Walk-in tại bến (còn ghế + thẻ tháng)"

    WAITLISTED --> CONFIRMED: "Có người hủy / Tăng sức chứa (FIFO #1)"
    WAITLISTED --> BOARDED: "Quét QR vớt tại bến (Boarding mở & còn ghế trống)"
    WAITLISTED --> CANCELLED: "SV tự hủy / ĐPV hủy chuyến"
    WAITLISTED --> EXPIRED: "Xe DEPARTED"

    CONFIRMED --> BOARDED: "Quét QR / Tick lên xe đúng chuyến"
    CONFIRMED --> CANCELLED: "SV tự hủy / ĐPV hủy chuyến"
    CONFIRMED --> NO_SHOW: "ĐPV chốt vắng (>= T-15p) / Xe DEPARTED"

    NO_SHOW --> BOARDED: "Hoàn tác khi SV chạy tới kịp & còn ghế trống"
    BOARDED --> CONFIRMED: "ĐPV hoàn tác tick nhầm (trước DEPARTED)"
```

### Bảng Quy Tắc Cốt Lõi
- **`BR-01` (Khóa danh tính & OTP):** `1 MSSV ↔ 1 Email` cố định sau lần tạo đầu tiên. OTP có hạn 5 phút, tối đa 5 lần nhập sai, cooldown gửi lại 60 giây. Mọi API phân quyền chặt qua session role (`STUDENT`, `COORDINATOR`, `ADMIN`).
- **`BR-02` (Thẻ tháng & PayOS):** Hạn thẻ `+30 ngày` (cộng dồn nếu thẻ hiện tại còn hạn). Mỗi SV chỉ giữ tối đa 1 đơn PayOS `PENDING`; tạo mới tự hủy đơn cũ. Webhook/Polling xử lý idempotent theo `order_code`.
- **`BR-03` (Điều kiện đặt chỗ):** Chỉ đặt được khi `user.locked_until < NOW()`, có Thẻ tháng `valid_until >= trip.departure_time`, `trip.status = 'OPEN'`, và `trip.departure_time > NOW()`.
- **`BR-04` (Chống đặt trùng):**
  - Không đặt 2 vé active (`CONFIRMED` / `WAITLISTED` / `BOARDED`) trên cùng 1 chuyến (ép bằng Partial Unique Index DB).
  - Không đặt 2 chuyến trong cùng ngày có `|tripA.departure_time - tripB.departure_time| < 60 phút` (tính cho vé `CONFIRMED` / `WAITLISTED`).
- **`BR-05` (Atomic Seat & FIFO bất biến):** Khóa dòng `trips` bằng `SELECT ... FOR UPDATE`. Thứ hạng hàng chờ tính động bằng `ROW_NUMBER() OVER (ORDER BY waitlist_seq ASC)` trên các vé `WAITLISTED` — tuyệt đối không cập nhật tay thứ hạng từng dòng khi hủy/đôn.
- **`BR-06` (Chống spam hủy/đặt lại):** Tối đa **2 lần hủy** trên cùng 1 `trip_id` / `user_id`; đặt lại luôn tạo bản ghi mới cuối hàng chờ. Hủy vé bắt buộc khóa `FOR UPDATE` trên chính `reservation` để chống double-cancel đôn 2 người.
- **`BR-07` (Cut-off & Strike):**
  - `T - 60 phút`: Cảnh báo hàng chờ chưa có chỗ.
  - `T - 30 phút`: Hạn cuối hủy miễn phạt. Hủy `CONFIRMED` sau `T - 30p` hoặc bị `NO_SHOW` → `+1 Strike`. Đạt `3 Strike` → **khóa quyền đặt chỗ online trong vòng 7 ngày** (`locked_until = NOW() + 7 days`) và đặt lại `strike_count = 0` cho chu kỳ mới sau khi hết hạn phạt; trong lúc bị khóa không đặt được bất kỳ chuyến nào trên web (chỉ được phép ra bến vớt Walk-in nếu xe còn ghế trống và còn Thẻ tháng) và được gửi tối đa 1 đơn xin mở khóa (`PENDING`) tới Admin cho đợt khóa đó.
  - `T - 15 phút` (hoặc khi ĐPV bật `boarding_opened_at`): Dừng tự động đôn online khi có người hủy để tránh giẫm chân với ĐPV đang vớt trực tiếp tại bến.
- **`BR-08` (Sửa/Hủy chuyến):** Chặn `new_capacity < occupied_count` (trong đó `occupied_count = CONFIRMED + BOARDED`). Tăng sức chứa (khi chưa vào Boarding) → tự động đôn tối đa phần dư từ đầu hàng chờ. Khi chuyến đã có `>= 1` vé `BOARDED`, khóa sửa `origin_id`, `destination_id` & `capacity`. Mọi thao tác tạo/sửa/hủy chuyến bắt buộc ghi `audit_logs`.
- **`BR-09` (Bất biến Boarding):** Tổng `confirmed_chua_xu_ly + boarded_count <= capacity` ở mọi thời điểm. Quét QR sai `trip_id` hoặc vé `CANCELLED`/`NO_SHOW`/`EXPIRED` đều từ chối ngay. Vé `WAITLISTED` chỉ quét lên `BOARDED` được khi đã vào khung Boarding (`>= T - 15p` hoặc `boarding_opened_at IS NOT NULL`) và `occupied_count < capacity`. Chặn tạo/sửa `departure_time <= NOW()` và `origin_id = destination_id`.
- **`BR-10` (Chống double-submit & Múi giờ):** Mọi button action trên FE phải `disabled` trong lúc pending. Mọi lọc ngày & hiển thị dùng `Asia/Ho_Chi_Minh` (`UTC+7`).

---

## 3. Các Trường Hợp Biên & Trạng Thái Lỗi (Edge Cases & Error States)

| Kịch bản | Nguyên nhân / Trigger | Hành vi mong đợi của hệ thống |
| :--- | :--- | :--- |
| **2 SV bấm đặt ghế cuối cùng lúc** | Request A & B cùng tới `POST /api/reservations` khi còn 1 ghế | Request nhận lock `FOR UPDATE` trước được `CONFIRMED` + mã vé; Request sau thấy hết chỗ → tự vào `WAITLISTED #1` (HTTP 201 kèm trạng thái rõ ràng). |
| **SV bấm đúp nút Hủy vé (hoặc mở 2 tab)** | 2 request `POST /api/reservations/:id/cancel` gửi đồng thời | Request 1 khóa vé `FOR UPDATE`, chuyển `CANCELLED` và đôn `#1`. Request 2 đọc lại trạng thái đã là `CANCELLED` → trả `409 Conflict`, tuyệt đối không đôn thêm `#2`. |
| **Quét QR của vé sai chuyến / vé đã hủy** | SV giơ ảnh QR chuyến 08:00 tại xe 07:00, hoặc QR vé đã `CANCELLED` | API `/boarding/scan` kiểm tra `trip_id` & `status` → trả `400/409` kèm banner đỏ: *"Vé thuộc chuyến 08:00"* hoặc *"Vé đã bị hủy — Không hợp lệ"*. |
| **Quét QR vé `WAITLISTED` tại cửa xe** | SV hàng chờ đưa QR (hoặc MSSV) tại bến | Nếu chưa vào giờ Boarding hoặc `Ghế trống thực tế == 0` → báo từ chối (*"Chưa tới giờ vớt / Xe đã đủ chỗ"*). Nếu đã mở Boarding và còn ghế trống → cho `BOARDED` ngay (không cần ĐPV gọi tên, không hủy vé chờ khác). |
| **ĐPV giảm sức chứa nhỏ hơn số vé đã xác nhận** | Đã có 25 vé `CONFIRMED`, ĐPV sửa `capacity = 20` | Chặn cứng `400 Bad Request`: *"Đã có 25 vé xác nhận, không thể giảm sức chứa xuống dưới 25. Hãy hủy chuyến nếu đổi xe nhỏ hơn."* |
| **SV gia hạn thẻ tháng hoặc PayOS webhook chậm** | Thẻ cũ còn 5 ngày; hoặc webhook chưa tới sau khi SV chuyển khoản | Cộng dồn `+30 ngày` vào `valid_until` cũ. FE polling `GET /api/passes/status/:orderCode` chủ động hỏi PayOS mỗi 3s; transaction idempotent đảm bảo chỉ cộng 1 lần. |
| **SV đã lên xe (`BOARDED`) bấm Hủy trên app** | SV ngồi trên xe mở `/my-tickets` tìm nút hủy | FE ẩn nút Hủy; nếu gọi API trực tiếp, BE trả `400`: *"Vé đã lên xe, không thể hủy"*. |
| **ĐPV đổi giờ chuyến gây trùng lịch SV cũ** | Chuyến A đổi 07:00 → 08:00, trùng với chuyến B (08:15) mà SV đã đặt | Không xóa vé của SV; gửi In-app + Email báo lịch mới kèm cảnh báo trùng lịch để SV tự chọn giữ 1 chuyến. |
| **Mạng hội trường chặn cổng SMTP lúc demo** | Gửi OTP / thông báo qua SMTP bị timeout | Không làm treo request chính; log OTP & nội dung mail ra console/bảng `notifications` (và cờ `DEV_OTP_PREVIEW` khi demo) để trình chiếu trơn tru. |

---

## 4. Thực Thể Dữ Liệu Cốt Lõi (Core Data Entities)

```mermaid
erDiagram
    users ||--o{ monthly_passes : "owns"
    users ||--o{ payment_transactions : "pays"
    users ||--o{ reservations : "books"
    users ||--o{ notifications : "receives"
    users ||--o{ strike_appeals : "submits"
    locations ||--o{ trips : "origin_or_dest"
    trips ||--o{ reservations : "has"
    users ||--o{ audit_logs : "performs"

    users {
        uuid id PK
        varchar student_id UK "Nullable for Admin/Coordinator"
        varchar email UK "Locked 1-1 with student_id"
        varchar full_name
        varchar role "STUDENT | COORDINATOR | ADMIN"
        int strike_count "Default 0"
        timestamptz locked_until
        boolean is_active
    }
    monthly_passes {
        uuid id PK
        uuid user_id FK
        timestamptz valid_from
        timestamptz valid_until
    }
    payment_transactions {
        uuid id PK
        uuid user_id FK
        bigint order_code UK
        int amount
        varchar status "PENDING | PAID | CANCELLED"
        text checkout_url
        timestamptz paid_at
    }
    locations {
        uuid id PK
        varchar name UK
        varchar kind "PICKUP_POINT | CAMPUS"
        text address_note
        text maps_url
        boolean is_active
    }
    trips {
        uuid id PK
        uuid origin_id FK
        uuid destination_id FK
        timestamptz departure_time
        int capacity
        varchar status "OPEN | DEPARTED | CANCELLED"
        timestamptz boarding_opened_at "Nullable; set when demo/early boarding starts"
        int waitlist_seq_counter "Monotonic sequence"
        text cancel_reason
    }
    reservations {
        uuid id PK
        uuid trip_id FK
        uuid user_id FK
        varchar ticket_code UK "FBUS-XXXX (generated for all bookings)"
        varchar status "CONFIRMED | WAITLISTED | BOARDED | CANCELLED | NO_SHOW | EXPIRED"
        varchar entry_type "BOOKED | WALK_IN"
        int waitlist_seq "Assigned on WAITLISTED"
        timestamptz boarded_at
        timestamptz cancelled_at
        timestamptz no_show_at
        timestamptz created_at
    }
    notifications {
        uuid id PK
        uuid user_id FK
        uuid trip_id FK
        varchar type "PROMOTED | WAITLIST_WARN_60 | REMINDER_30 | SCHEDULE_CHANGE | TRIP_CANCELLED"
        varchar title
        text message
        boolean is_read
        boolean email_sent
    }
    audit_logs {
        uuid id PK
        uuid actor_id FK
        varchar entity_type
        uuid entity_id
        varchar action
        text reason
        jsonb old_data
        jsonb new_data
    }
    strike_appeals {
        uuid id PK
        uuid user_id FK
        text reason
        varchar status "PENDING | APPROVED | REJECTED"
        text admin_note
        uuid reviewed_by FK
        timestamptz reviewed_at
    }
```

*(Bổ sung 1 bảng nhỏ hỗ trợ kỹ thuật: `system_configs` lưu `pass_price`, `cutoff_warn_mins=60`, `cutoff_cancel_mins=30`, `boarding_open_mins=15`, `max_strikes=3`; các trường OTP được gộp trực tiếp vào `users`.)*

---

## 5. Danh Sách Màn Hình, API & Wireframe Cốt Lõi

### Danh sách Màn hình (8 màn hình — Mobile-first Responsive)
1. `/login` — Đăng nhập OTP (chọn Sinh viên mới/cũ, hoặc ĐPV/Admin).
2. `/pass` — Trạng thái Thẻ tháng + Mua/Gia hạn qua QR PayOS + Polling trạng thái.
3. `/trips` — Tra cứu chuyến theo Ngày & Điểm đón + Đặt chỗ tức thì (kèm chuông thông báo).
4. `/my-tickets` — Vé của tôi (tab Đang hoạt động / Lịch sử), hiển thị mã vé `FBUS-XXXX` + QR Code cho cả vé `CONFIRMED` và `WAITLISTED (#N)` + nút Hủy vé.
5. `/notifications` — Trung tâm thông báo (lịch sử đôn chỗ, nhắc T-60/T-30, đổi lịch).
6. `/coordinator/trips` — Danh sách & Form Mở / Sửa / Hủy chuyến (chọn điểm đón chuẩn) + nút Demo Trigger mốc thời gian.
7. `/coordinator/trips/[id]/boarding` — Màn hình Điểm danh: 2 danh sách tách biệt (Có chỗ / Hàng chờ), thanh đối chiếu `Đã lên / Đã có chỗ / Sức chứa`, 1 máy quét QR + ô nhập MSSV/Mã vé dùng chung cho cả vé `CONFIRMED` và vớt `WAITLISTED` + ô đón `WALK_IN` + nút Chốt xuất bến (`DEPARTED`).
8. `/admin` — Trang Quản trị siêu gọn 4 tab: `Địa điểm chuẩn (Điểm đón & Trường)` | `Điều phối viên & Audit Log` | `Giao dịch PayOS` | `Mở khóa Strike & Cấu hình`.

### Danh sách API Chính (Nhóm để BE chia việc)
- **Auth & Pass (`Phúc` + `Bạn`):** `POST /api/auth/request-otp`, `POST /api/auth/verify-otp`, `POST /api/auth/logout`, `GET /api/passes/me`, `POST /api/passes/checkout`, `POST /api/passes/webhook`, `GET /api/passes/status/[orderCode]`.
- **Trips & Reservations (`Bạn` + `Phúc`):** `GET /api/trips`, `POST /api/trips`, `PATCH /api/trips/[id]`, `POST /api/trips/[id]/cancel`, `POST /api/reservations`, `POST /api/reservations/[id]/cancel`, `GET /api/reservations/my`.
- **Boarding & Notifications (`Phúc`):** `GET /api/coordinator/trips/[id]/roster`, `POST /api/coordinator/trips/[id]/boarding/open-demo`, `POST /api/coordinator/trips/[id]/boarding/scan` (quét QR/Mã vé/MSSV cho cả `CONFIRMED` và vớt `WAITLISTED`), `POST /api/coordinator/trips/[id]/boarding/no-show`, `POST /api/coordinator/trips/[id]/boarding/undo-no-show`, `POST /api/coordinator/trips/[id]/boarding/walk-in`, `POST /api/coordinator/trips/[id]/depart`, `GET /api/notifications`, `POST /api/demo/trigger-reminders`.
- **Admin & Public Lookup (`Tùng`):** `GET /api/locations`, `POST/PATCH /api/admin/locations`, `GET/POST /api/admin/coordinators`, `GET /api/admin/transactions`, `POST /api/appeals`, `GET /api/appeals/my`, `GET /api/admin/strikes`, `POST /api/admin/appeals/[id]/review`, `POST /api/admin/strikes/[userId]/reset`, `GET /api/admin/audit-logs`, `GET/PATCH /api/admin/configs`.

### Wireframe Trực Quan 3 Màn Hình Trọng Tâm

#### A. Màn hình Tra chuyến & Đặt chỗ (`/trips` — `Thành`)
```text
+-------------------------------------------------------------------+
| F-BUS | [Tra chuyến] [Vé của tôi] [Thẻ tháng: Còn 28 ngày]  (Bell)|
+-------------------------------------------------------------------+
| Ngày: [ 2026-12-01 v ]   Điểm đón: [ Tất cả điểm đón v ]  [Tìm]   |
+-------------------------------------------------------------------+
| 07:00 | KTX Khu A -> FPTU Campus                                  |
| Cổng chính đối diện nhà bảo vệ (Xem Maps)                         |
| Sức chứa: 30  |  Còn trống: 1 ghế  |  Đang chờ: 0                 |
| [ MỞ ĐĂNG KÝ ]                                 [ Đặt chỗ ngay ]   |
+-------------------------------------------------------------------+
| 07:30 | KTX Khu A -> FPTU Campus                                  |
| Sức chứa: 30  |  Còn trống: 0 ghế  |  Đang chờ: 3                 |
| [ HẾT CHỖ - CÓ HÀNG CHỜ ]                  [ Đăng ký hàng chờ ]   |
+-------------------------------------------------------------------+
```

#### B. Màn hình Vé của tôi (`/my-tickets` — `Thành`)
```text
+--------------------------------------------------+
| VÉ CỦA TÔI             [ Đang hoạt động | Lịch sử]|
+--------------------------------------------------+
| [ ĐÃ CÓ CHỖ ]                    Mã vé: FBUS-8421|
| 07:00 - 01/12/2026 | KTX Khu A -> FPTU Campus    |
|               +-------------------+              |
|               |  [ QR CODE SVG ]  |              |
|               +-------------------+              |
| Lưu ý: Hủy sau 06:30 tính 1 Strike.   [ Hủy vé ] |
+--------------------------------------------------+
| [ ĐANG CHỜ #2 ]                    Mã vé: FBUS-9104|
| 12:30 - 01/12/2026 | Ngã tư Thủ Đức -> FPTU      |
|               +-------------------+              |
|               |  [ QR CODE SVG ]  |              |
|               +-------------------+              |
| Chú ý: Mang QR ra bến vớt nếu có ghế. [ Hủy chờ ]|
+--------------------------------------------------+
```

#### C. Màn hình Điểm danh tại bến (`/coordinator/trips/[id]/boarding` — `Kỳ`)
```text
+-----------------------------------------------------------------------+
| <- Quay lại | 07:00 KTX Khu A -> FPTU  [OPEN]   [Mở Boarding Demo]    |
| Đối chiếu: Đã lên: 26 | Chưa lên: 3 | Trống thực tế: 1 | Sức chứa: 30 |
| [===========================>--------] 26 / 30                        |
+-----------------------------------------------------------------------+
| [ Bật Camera Quét QR ]  hoặc Nhập MSSV / Mã vé: [SE181234    ] [Lên]  |
| (Dùng chung cho cả vé Có chỗ & vé Hàng chờ khi có ghế trống)          |
+-----------------------------------+-----------------------------------+
| DANH SÁCH CÓ CHỖ (29)             | HÀNG CHỜ (3)                      |
| - SE180001 | An     [Đã lên xe]   | #1 SE180099 | Bình  [Chờ QR]      |
| - SE180002 | Bảo    [Lên][No-show]| #2 SE180105 | Châu  [Chờ QR]      |
| - SE180003 | Cường  [NO_SHOW]     | #3 SE180112 | Dũng  [Chờ QR]      |
|            [Hoàn tác No-show]     | --------------------------------- |
|                                   | Vãng lai (sau khi vớt tại cửa xe):|
|                                   | MSSV: [________] [Đón Walk-in]    |
+-----------------------------------+-----------------------------------+
|                                   [ XE ĐÃ XUẤT BẾN (CHỐT DEPARTED) ]  |
+-----------------------------------------------------------------------+
```
