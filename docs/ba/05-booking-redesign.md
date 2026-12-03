# Tổng Hợp Nghiệp Vụ Đặt Chỗ, Hàng Chờ & Điểm Danh Tại Bến (`docs/ba/05-booking-redesign.md`)

> Tài liệu chuẩn hóa toàn bộ luồng nghiệp vụ khâu **Booking – Waitlist – Boarding/Walk-in – Theo dõi chặng** cho mô hình **Tuyến đa trạm (`routes` / `route_stops`)** trên F-BUS.

---

## 1. Nguyên Tắc Rút Gọn (2 Mốc Thời Gian Duy Nhất)

Hệ thống loại bỏ hoàn toàn các mốc rườm rà (`T - 60p`, `PENDING_PAYMENT` giữ chỗ ảo 10 phút khi đặt mới lẫn khi đôn hàng chờ, thao tác ĐPV bấm `No-show` thủ công từng người trước giờ chạy, nút `Hoàn tác No-show` và luồng `BackupTrip` — Xe tăng cường). Chỉ giữ đúng **2 mốc thời gian**:

1. **Mốc 1 — `T - 30 phút` trước giờ xe qua trạm lên của khách (`effectiveBoardingTime`):**
   - Hủy vé `CONFIRMED` **trước `T - 30p`**: miễn phạt (`0 Strike`), hoàn tiền vào **Ví F-BUS** (nếu là vé lượt đã trả tiền), và tự động đôn hàng chờ theo từng chặng.
   - Hủy vé `CONFIRMED` **trong vòng `T - 30p`** trước giờ xe qua trạm lên: tính **`+1 Strike`** (đủ 3 Strike khóa đặt chỗ 7 ngày), không hoàn tiền vé lượt.
   - Hủy vé `WAITLISTED`: **luôn miễn phạt (`0 Strike`)** ở mọi thời điểm (kể cả sau `T - 30p`, vì chưa chiếm ghế nào).

2. **Mốc 2 — Giờ xe qua trạm `k` (Luồng 2 bước tại bến):**
   - **Trước khi xe qua trạm `k`:**
     - **Đón khách `CONFIRMED`:** ĐPV quét QR hoặc nhập mã vé / MSSV → chuyển `BOARDED` + hiển thị thông báo **"Đã thanh toán (Thẻ/Ví) — KHÔNG thu tiền"**.
     - **Tuyệt đối không bấm `No-show` tay trước giờ chạy** để đảm bảo khách `CONFIRMED` đến sát giờ vẫn luôn giữ được ghế.
     - **Vớt khách sớm vào ghế trống thực tế:** Nếu tại trạm `k` trên chặng `[k, alightingStop)` vẫn còn ghế trống (`maxOccupiedOnRange < capacity`), ĐPV được phép vớt khách ngay (không cần đợi xe chạy).
   - **Bước 1 — `Chốt vắng mặt` (`POST /api/coordinator/trips/{id}/boarding/cutoff`):**
     - Khi đến giờ xe chạy tại trạm `k`, ĐPV bấm nút này để chuyển toàn bộ vé `CONFIRMED` có `boarding_stop_order <= k` chưa lên xe sang **`NO_SHOW` (`+1 Strike`, không hoàn tiền)** và toàn bộ vé `WAITLISTED` có `boarding_stop_order <= k` sang **`EXPIRED` (`0 Strike`)**.
     - **Xe vẫn đang ở bến (chưa khóa Boarding):** Ghế của các vé `NO_SHOW` được giải phóng ngay → ĐPV vớt thêm khách công bằng vào các slot vừa trống. Nếu khách bị `NO_SHOW` tới trễ, giữ nguyên vé `NO_SHOW` (`+1 Strike`) và tạo vé `WALK_IN` mới.
   - **Bước 2 — `Xác nhận rời bến` (`POST /api/coordinator/trips/{id}/depart-stop`):**
     - Bấm khi xe thực sự đóng cửa lăn bánh khỏi trạm `k`: chuyển `currentBoardingStopOrder` sang trạm `k + 1` (nếu là trạm đón cuối thì chuyển toàn chuyến sang `DEPARTED` và khóa hoàn toàn thao tác Boarding).

---

## 2. Đặt Vé, Kiểm Tra Trùng Chặng & Đôn Hàng Chờ (`Segment-Aware FIFO`)

### A. Đặt chỗ online (`POST /api/reservations`)
- **Hạn đặt vé:** Cho phép đặt đến sát giờ xe qua trạm lên (`effectiveBoardingTime > now`). Vé lượt mở đặt trong vòng **`48 giờ`** trước giờ xe qua trạm lên; Thẻ tuần/tháng đặt không giới hạn thời gian mở bán sớm.
- **Không có trạng thái `PENDING_PAYMENT` giữ chỗ trước:** Chỉ tạo vé `CONFIRMED` khi đã thanh toán xong ngay tại thời điểm đặt:
  - **Có Thẻ tuần/tháng còn hạn:** Đặt thẳng `CONFIRMED` (nếu còn chỗ trên toàn chặng) hoặc `WAITLISTED` (nếu kín chỗ trên bất kỳ đoạn nào của chặng).
  - **Không có Thẻ (Vé lượt):** Nếu còn chỗ, bắt buộc trừ **Ví F-BUS (`>= 7.000đ`)** để lên thẳng `CONFIRMED`. Nếu Ví chưa đủ `7.000đ`, giao diện khóa nút đặt và hướng dẫn sinh viên nạp tiền vào Ví qua chuyển khoản QR trước. Nếu hết chỗ, vào `WAITLISTED` (miễn phí).
- **Kiểm tra trùng giờ theo đúng khoảng thời gian chặng `[effectiveBoardingTime, effectiveAlightingTime)`:**
  - Chỉ chặn (`409 Conflict`) khi khoảng thời gian ngồi trên xe của chặng đang đặt giao nhau với chặng của một vé đang hoạt động khác (`effectiveBoardingTime < otherAlightAt && otherBoardAt < effectiveAlightingTime`).
  - Cho phép đặt các chuyến/chặng nối tiếp nhau ngay sau khi chuyến trước kết thúc (không chặn oan theo mốc lệch `60 phút` giờ khởi hành).

### B. Tự động đôn hàng chờ khi có người hủy / tăng ghế
- Duyệt danh sách `WAITLISTED` theo thứ tự **`waitlist_seq ASC` (FIFO)**.
- Với từng vé chờ `w` có chặng `[w.boardingStopOrder, w.alightingStopOrder)`:
  1. Kiểm tra `SegmentOccupancyHelper.maxOccupiedOnRange(occupied, w.boardingStopOrder, w.alightingStopOrder) < capacity`.
  2. **Chỉ đôn `w` nếu `w` đủ điều kiện thanh toán ngay:** có **Thẻ tuần/tháng còn hạn** hoặc **Ví F-BUS `>= single_trip_price` (`7.000đ`)** (hệ thống tự trừ Ví ngay và chuyển `CONFIRMED`).
  3. **Không bao giờ tự động đôn vào trạng thái `PENDING_PAYMENT`** để tránh bẫy phạt Strike oan. Nếu `w` không đủ Thẻ/Ví hoặc chặng của `w` vẫn vướng đoạn kín chỗ → giữ nguyên `w` ở `WAITLISTED` và xét tiếp người chờ phía sau.

---

## 3. Điểm Danh Chung (`Mã vé / MSSV`) & Vớt Khách 3 Trường Hợp Tại Bến

Trên màn hình Boarding (`/coordinator/trips/[id]/boarding`), ĐPV sử dụng **1 ô nhập chung `Mã vé / MSSV`** (và Camera quét QR):
- `Trạm lên` cho Walk-in luôn khóa theo **trạm xe đang dừng (`currentBoardingStopOrder`)**, ĐPV chỉ chọn `Trạm xuống`.
- Khi nhập **mã vé (`FBUS-XXXX`)** hoặc **MSSV**:
  1. **Khách đã có vé `CONFIRMED` trên chuyến:** Chuyển `BOARDED`, giữ nguyên `Trạm lên` & `Trạm xuống` gốc trên vé.
     - *Trường hợp lên sớm ở trạm trước (`boardingStopOrder > currentStop`, Hướng A):* Kiểm tra sức chứa đoạn `[currentStop, boardingStopOrder)`. Nếu còn chỗ → cho `BOARDED` và cập nhật `boardingStopOrder = currentStop`; nếu đoạn giữa đã kín → từ chối.
  2. **Khách đang `WAITLISTED` trên chuyến:** Ủy quyền sang quy trình kiểm tra thanh toán 3 trường hợp bên dưới, **giữ nguyên `Trạm lên` & `Trạm xuống` gốc** trên vé. Nếu lên sớm ở trạm trước (`boardingStopOrder > currentStop`), kiểm tra đủ chỗ trên cả đoạn `[currentStop, alightingStopOrder)`.
  3. **Khách chưa có vé còn hiệu lực trên chuyến** (chưa đặt, vé cũ `NO_SHOW` / `EXPIRED`, hoặc khách đã xuống ở trạm trước `alightingStopOrder <= currentStop` muốn lên lại chặng tiếp theo): Chuyển sang `POST /api/coordinator/trips/{id}/boarding/walk-in` với `Trạm lên` (hiện tại) và `Trạm xuống` đang chọn:
     - *Kiểm tra trùng giờ Walk-in:* Nếu SV có vé **`CONFIRMED` / `BOARDED`** trùng khoảng thời gian ở chuyến khác → chặn (`409`). Nếu SV có vé **`WAITLISTED`** trùng khoảng thời gian ở chuyến khác → không chặn lên Walk-in, đồng thời **tự động hủy (`CANCELLED`, `0 Strike`)** vé `WAITLISTED` trùng giờ đó để tránh bị đôn rồi dính Strike oan.

| Trường hợp thanh toán (Waitlist / Walk-in) | Xử lý hệ thống | Thông báo / Popup cho ĐPV |
|---|---|---|
| **1. Đã có tài khoản + Thẻ tuần/tháng còn hạn** | Cho lên xe (`BOARDED`), `paid_amount = 0` | **Banner xanh:** *"SV có Thẻ tuần/tháng — KHÔNG thu tiền"* |
| **2. Đã có tài khoản + Ví F-BUS `>= 7.000đ`** | Tự trừ `7.000đ` từ `wallet_balance`, cho lên xe (`BOARDED`) | **Banner xanh:** *"Đã trừ 7.000đ từ Ví F-BUS — KHÔNG thu tiền mặt"* |
| **3. Chưa có tài khoản, HOẶC không có Thẻ & Ví `< 7.000đ`** | Trả `PAYMENT_REQUIRED` (chưa lưu `BOARDED` cho tới khi ĐPV xác nhận thu tiền) | **Popup cam:** *"Thu tiền mặt trực tiếp tại bến (7.000đ)"* + nút **"Đã thu tiền & Cho lên xe"** |

---

## 4. Quy Tắc Lưu Trữ Vé (`reservations`)

- Schema bảng `reservations` cho phép `user_id` nhận `NULL`, bổ sung `guest_student_id VARCHAR(20)`, và dùng partial unique index `uq_active_reservation_per_trip` trên `(trip_id, user_id, boarding_stop_order)` (khi `user_id IS NOT NULL AND status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED')`) để vừa chống đặt trùng trên cùng trạm lên, vừa cho phép một sinh viên đã xuống ở trạm trước lên lại chặng tiếp theo trên cùng chuyến.

| Đối tượng lên xe | Cách lưu `reservations` | `ticket_code` | `user_id` |
|---|---|---|---|
| **Khách `CONFIRMED`** | Cập nhật vé hiện có → `BOARDED` | Giữ mã cũ | `users.id` |
| **Khách đang `WAITLISTED` được vớt** | Cập nhật chính vé `WAITLISTED` đó → `BOARDED` | Giữ mã cũ | `users.id` |
| **Khách `NO_SHOW` quay lại vớt / lên lại chặng sau** | Giữ nguyên vé cũ + tạo vé `WALK_IN` mới (`BOARDED`) | Sinh mã `FBUS-XXXX` mới | `users.id` |
| **Walk-in ĐÃ có tài khoản** | Tạo vé `WALK_IN` mới (`BOARDED`) | Sinh mã `FBUS-XXXX` mới | `users.id` |
| **Walk-in CHƯA có tài khoản** | Tạo vé `WALK_IN` mới (`BOARDED`), **không tạo user rác** | Sinh mã `FBUS-XXXX` mới | `NULL` (lưu MSSV vào `guest_student_id`) |

---

## 5. Đối Soát Theo Trạm, Lịch Sử Vé & Bản Đồ Đội Xe

- **Màn hình Boarding (`/coordinator/trips/[id]/boarding`):**
  - Thanh đối chiếu (`ReconciliationBar`) và danh sách hành khách lọc đồng bộ theo trạm đang chọn `k` (`boardingStopOrder <= k < alightingStopOrder`), đảm bảo luôn khớp `Đã lên + Chưa lên + Ghế trống = Sức chứa`.
  - Hiển thị đầy đủ dãy trạm kèm điểm đến cuối; khi chuyến `DEPARTED` tự động đánh dấu đã tới trạm cuối.
  - Mọi lỗi quét/lên xe (ví dụ: *"Sinh viên đã lên xe"*) hiển thị bằng **Modal Popup đỏ** rõ ràng giữa màn hình.
- **Trang `Vé của tôi` (`/my-tickets`):**
  - Vé `BOARDED` tự động chuyển từ tab `Đang hoạt động` sang `Lịch sử chuyến` ngay khi chuyến kết thúc (`trip.status != OPEN`) hoặc xe đã qua trạm xuống của vé (`currentBoardingStopOrder >= alightingStopOrder`).
- **Trang Điều phối viên (`/coordinator` & `Bản đồ Live Fleet`):**
  - Thẻ chuyến hiển thị khoảng giờ `giờ đi → giờ đến dự kiến`, dùng API `/api/coordinator/trips` để hiển thị đủ mọi chuyến trong ngày.
  - Trên `Bản đồ Live Fleet`: hiển thị giờ/ngày khởi hành, tên trạm hiện tại và bộ lọc `Hôm nay / Tất cả`. Nếu chuyến chưa có GPS ping, tọa độ xe tự động cập nhật theo tọa độ của `currentBoardingStopOrder` mỗi khi ĐPV bấm rời trạm (vẽ icon xe cho các chuyến có GPS live hoặc `currentStopOrder > 1`).
