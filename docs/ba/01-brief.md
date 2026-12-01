# Bản Tóm Tắt Dự Án (Project Brief): Đặt Chỗ Xe Buýt F-BUS (`[DT-01]`)

## 1. Mục tiêu & Hạn chót (Goal & Deadline)

Xây dựng hệ thống web quản lý đăng ký chỗ và điểm danh lên xe F-BUS theo chuyến cho 2 tác nhân chính theo đề bài (**Sinh viên**, **Điều phối viên**) cùng 1 vai trò **Quản trị viên (`ADMIN`)** siêu gọn để tách bạch quyền nhạy cảm và kiểm soát lạm quyền. Hệ thống dùng mô hình **Thẻ tháng PayOS** làm điều kiện bắt buộc để đặt chỗ và lên xe; đảm bảo không vượt sức chứa khi đặt ghế cuối đồng thời (`SELECT ... FOR UPDATE`), tự động đôn hàng chờ theo thứ tự FIFO bất biến, và ghi nhận Audit Log toàn bộ thao tác vận hành quan trọng.

- **Mốc demo / chấm điểm:** Thứ Sáu, ngày 04/12/2026 (4 ngày tính từ 30/11; đóng băng code vào chiều Thứ Năm, 03/12).

## 2. Người dùng & Vai trò (Users & Roles)

| Vai trò | Mục tiêu chính | Quyền truy cập |
| :--- | :--- | :--- |
| **Sinh viên (`STUDENT`)** | Mua/gia hạn thẻ tháng (PayOS), tra cứu chuyến, đặt hoặc hủy vé, xem vé QR và nhận thông báo. | Đăng ký khóa cứng `1 MSSV ↔ 1 Email` qua Email OTP; đăng nhập bằng `MSSV/Email + Mật khẩu`; bắt buộc có Thẻ tháng còn hạn để đặt vé; chỉ thao tác trên vé của mình. |
| **Điều phối viên (`COORDINATOR`)** | Mở/sửa/hủy chuyến (từ điểm đón chuẩn), theo dõi 2 danh sách (Có chỗ / Hàng chờ), quét QR điểm danh, vớt khách tại bến và chốt xuất bến. | Toàn quyền vận hành chuyến & điểm danh (mọi thao tác sửa/hủy chuyến đều ghi `Audit Log` kèm lý do); **không hủy lẻ vé của sinh viên**, không tự sửa tiền hay mở khóa Strike. |
| **Quản trị viên (`ADMIN`)** | Quản lý điểm đón chuẩn, tài khoản ĐPV, đối soát giao dịch PayOS, cấu hình mốc Cut-off, xem Audit Log và mở khóa Strike. | Trang quản trị `/admin` siêu gọn (1 màn hình đa tab); không can thiệp điểm danh tại bến. |

## 3. Phạm vi triển khai — Trong phạm vi (In-Scope MVP)

1. **Xác thực chống mạo danh, Ví nội bộ & Thẻ Tuần/Tháng/Vé lẻ PayOS:** Đăng ký Sinh viên khóa cứng `1 MSSV ↔ 1 Email` qua Email OTP (Gmail SMTP/Brevo); đăng nhập chung bằng `MSSV hoặc Email + Mật khẩu` (JWT Bearer); phân quyền `STUDENT` / `COORDINATOR` / `ADMIN` ở mọi API. Sinh viên mua **Thẻ tháng** (30 ngày, 50k), **Thẻ tuần** (7 ngày, 15k) hoặc **Vé lẻ từng chuyến** (7k, trong vòng 48h trước giờ chạy, giữ chỗ `PENDING_PAYMENT` 10 phút) qua PayOS hoặc **Ví nội bộ F-BUS** (`/api/wallet/me`, nhận hoàn tiền khi hủy vé lẻ).
2. **Mô hình Chuyến & Tra cứu thời gian thực:** Mỗi chuyến chạy theo mô hình **`1 Điểm đón duy nhất → 1 Điểm đến duy nhất`** (cả điểm đón và điểm đến/trường đều chọn từ danh mục Địa điểm chuẩn `locations` do Admin quản lý, kèm ghi chú vị trí đứng chờ / link Google Maps tĩnh, không dùng Map SDK). Lọc theo ngày và điểm đón; xem giờ chạy, sức chứa, chỗ trống, số người chờ và trạng thái.
3. **Đặt chỗ Atomic, Chống trùng & Hàng chờ FIFO bất biến:** Dùng `SELECT ... FOR UPDATE` đảm bảo 2 request đặt ghế cuối đồng thời chỉ 1 người nhận `CONFIRMED`, người còn lại vào `WAITLISTED (#1)`. Chặn đặt trùng 1 chuyến, chặn đặt 2 chuyến cùng ngày lệch `< 60 phút`, giới hạn tối đa 2 lần hủy/chuyến (đặt lại luôn xếp cuối). Thứ tự hàng chờ dùng `waitlist_seq` tăng dần bất biến + tính hạng động (không bao giờ lệch `#1, #2`).
4. **Hủy vé, Hai mốc Cut-off & Điểm vi phạm (Strike):**
   - **`T - 60 phút` (Cảnh báo hàng chờ):** Gửi thông báo cho người còn `WAITLISTED` để chủ động hủy tìm phương án khác hoặc ra bến chờ vớt.
   - **`T - 30 phút` (Cut-off hủy miễn phạt):** Hủy trước mốc này miễn phạt và tự động đôn `#1` (khóa `FOR UPDATE` trên chính vé đang hủy để chống double-cancel đôn 2 lần); hủy sau mốc này hoặc `NO_SHOW` tính **1 Strike** (đủ 3 Strike bị **khóa quyền đặt chỗ online trong vòng 7 ngày**, chỉ được ra bến vớt Walk-in nếu còn ghế; SV đang bị khóa có thể gửi **đơn xin mở khóa kèm lý do** để `ADMIN` xem xét duyệt/từ chối).
5. **Quản lý, Sửa & Hủy chuyến bởi Điều phối viên (có Audit Log):** Chặn tạo/sửa `departure_time <= NOW()`. Chặn cứng giảm sức chứa `< occupied_count (CONFIRMED + BOARDED)`; tăng sức chứa tự động đôn từ đầu hàng chờ (trước giờ Boarding). Khi chuyến đã có người `BOARDED`, khóa sửa điểm đón & sức chứa. Đổi lịch ở trạng thái `OPEN` giữ nguyên vé hợp lệ cũ (kể cả nếu lệch qua ngày hết hạn thẻ mới của SV) và gửi In-app + Email (kèm cảnh báo nếu trùng lịch chuyến khác). Cho phép **Hủy cả chuyến** (bắt buộc nhập lý do + xác nhận, không phạt Strike SV).
6. **Vé QR, Điểm danh tại bến & Chốt xuất bến (`DEPARTED`):**
   - Cả vé `CONFIRMED` và `WAITLISTED` đều có mã ngắn (`FBUS-XXXX`) + QR ngay khi đặt (mã vé giữ nguyên khi được đôn). Khóa State Machine 6 trạng thái (`CONFIRMED`, `WAITLISTED`, `BOARDED`, `CANCELLED`, `NO_SHOW`, `EXPIRED`); chặn quét QR **nhầm chuyến**, vé hủy/vắng mặt không thể quét thành `BOARDED`, vé đã `BOARDED` không thể tự hủy.
   - Chỉ mở `NO_SHOW` và **vớt chỗ tại bến** từ `T - 15 phút` (có nút mở sớm demo); cho **Hoàn tác `NO_SHOW` & gỡ Strike** nếu xe chưa lấp đầy ghế. ĐPV **không gọi tên tìm người chờ**: SV `WAITLISTED` tự bước lại cửa xe đưa QR/MSSV để quét lên `BOARDED` nếu còn ghế trống thực tế (ai có mặt trước được vớt trước, không hủy oan người chờ khác cho tới khi xe `DEPARTED`). Đón **Walk-in** (còn Thẻ tháng) bằng MSSV sau khi đã đón hết khách chờ tại cửa xe. Nút **"Xe đã xuất bến (`DEPARTED`)"** chốt sổ chuyến (`CONFIRMED` chưa lên → `NO_SHOW`, `WAITLISTED` → `EXPIRED`). Thanh đối chiếu realtime: `Đã lên xe / Đã có chỗ / Sức chứa`.
7. **Trang `/admin` gọn, Thông báo & Bộ test nghiệm thu tự động:** Trang `/admin` (Điểm đón, Tài khoản ĐPV, Giao dịch PayOS, Mở khóa Strike, Audit Log, Cấu hình Cut-off); Trung tâm thông báo In-app + Email SMTP (đôn chỗ, T-60p, T-30p, đổi/hủy chuyến + nút giả lập mốc thời gian demo) + automated test chứng minh 2 request đặt ghế cuối đồng thời cho kết quả 1 `CONFIRMED` và 1 `WAITLISTED #1`.

## 4. Ngoài phạm vi — Tạm cắt để giữ tiến độ (Out-of-Scope)

- **Tích hợp Google Maps / Mapbox SDK & theo dõi GPS xe buýt realtime** (dùng tên điểm đón cố định + ghi chú vị trí / link Maps tĩnh).
- **1 chuyến có nhiều điểm đón phụ dọc đường với sức chứa biến thiên theo chặng** (chốt 1 điểm đón duy nhất → 1 điểm đến duy nhất).
- **Thanh toán theo chặng biến thiên hoặc hoàn tiền ra tài khoản ngân hàng ngoài** (hoàn tiền vé lẻ được cộng vào Ví nội bộ F-BUS).
- **Chọn số ghế vật lý trên sơ đồ xe (1A, 1B)** và **Xuất báo cáo Excel/CSV nâng cao** (chỉ làm thêm nếu dư giờ chiều Thứ 5).
- **PWA đầy đủ (Service Worker / Offline cache), Push Notification mobile, SMS/Zalo OA và SSO FPT.**

## 5. Ràng buộc, Giả định & Rủi ro (Constraints, Assumptions & Open Risks)

- **Phân công nhóm (5 thành viên):**
  - **Bạn (BA/PM/Fullstack):** Dựng khung Monorepo (`apps/web` Next.js + `apps/api` Spring Boot 3) & kết nối PostgreSQL (local dev, deploy Render + Vercel), DB schema, transaction `FOR UPDATE` (`PESSIMISTIC_WRITE` cho đặt ghế/đôn hàng chờ/boarding), State Machine, PayOS integration + concurrency test.
  - **Phúc (BE chính — Spring Boot):** Auth Email OTP (khóa `1 MSSV ↔ 1 Email`), API chuyến xe & điểm danh, In-app + SMTP notification (`JavaMailSender`), `@Scheduled` trigger T-60p / T-30p, Audit Log.
  - **Tùng (BE phụ — Data Analyst):** SQL DDL + Seed data mẫu, các API CRUD nhẹ cho `/admin` (điểm đón chuẩn, mở khóa Strike, giao dịch PayOS, thống kê `GROUP BY`) & tra cứu chuyến, chạy checklist test tay & concurrency script.
  - **Thành (FE — Sinh viên):** Mua thẻ tháng (PayOS QR), tra chuyến, đặt/hủy vé, Vé của tôi + QR, chuông thông báo, đăng nhập.
  - **Kỳ (FE — Điều phối viên & Admin):** Tạo/sửa/hủy chuyến, xem 2 danh sách, màn hình Boarding + quét QR camera + tìm MSSV vớt waitlist/walk-in + thanh đối chiếu, và trang `/admin` siêu gọn.
- **Quy chuẩn chống double-submit & Múi giờ:** Mọi button hành động trên FE bắt buộc chuyển trạng thái `disabled` + loading ngay khi bấm cho tới khi xử lý xong; BE vẫn khóa transaction (`FOR UPDATE` / hủy link PayOS `PENDING` cũ) để chặn trường hợp mở 2 tab hoặc gọi API trực tiếp. Lưu DB dạng `TIMESTAMPTZ` và ép hiển thị/lọc ngày thống nhất theo `Asia/Ho_Chi_Minh` (`UTC+7`) trên cả local và Render.
- **Kiến trúc giao diện (Mobile-first Responsive Web):** Responsive cho điện thoại và desktop; không cài Service Worker offline cache (tránh stale seat data), chỉ thêm `manifest.json` nhẹ nếu muốn ghim ra màn hình chính.
- **Rủi ro PayOS + SMTP + Camera QR khi demo:** Đã có sẵn PayOS và kinh nghiệm SMTP. Deploy Vercel/Render hoặc chạy tunnel HTTPS (`ngrok` / Cloudflare Tunnel) cho PayOS webhook + camera điện thoại; luôn giữ API polling PayOS, ô nhập MSSV/Mã vé dự phòng và log OTP fallback.
