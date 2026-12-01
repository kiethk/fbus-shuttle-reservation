# Đặc Tả Yêu Cầu Phần Mềm (SRS) — F-BUS Shuttle Reservation

- **Phiên bản:** 1.0 (Đồng bộ thực tế nhánh `dev`)
- **Ngày cập nhật:** 01/12/2026
- **Mốc Demo:** Thứ Sáu, 04/12/2026
- **Tài liệu nguồn:** [01-brief.md](ba/01-brief.md) | [02-flows.md](ba/02-flows.md) | [03-spec.md](ba/03-spec.md) | [fbsr-diagrams.drawio](diagrams/fbsr-diagrams.drawio)

---

## 1. Giới thiệu & Phạm vi Hệ thống

### 1.1 Mục đích
Xây dựng hệ thống web **F-BUS Shuttle Reservation** phục vụ đặt chỗ trước, quản lý hàng chờ tự động theo thứ tự FIFO, thanh toán không tiền mặt qua PayOS, và điểm danh lên xe bằng mã QR cho tuyến xe buýt sinh viên FPT University.

### 1.2 Phạm vi triển khai (In-Scope)
1. **Xác thực & Phân quyền:** Đăng ký Sinh viên khóa cứng `1 MSSV ↔ 1 Email` qua Email OTP (Brevo HTTPS / Gmail SMTP); đăng nhập chung bằng `MSSV/Email + Mật khẩu` (JWT Bearer); phân quyền 3 vai trò (`STUDENT`, `COORDINATOR`, `ADMIN`).
2. **Thanh toán linh hoạt (PayOS & Ví nội bộ):** Hỗ trợ **Thẻ tháng** (`50.000đ / 30 ngày`), **Thẻ tuần** (`15.000đ / 7 ngày`), **Vé lẻ từng chuyến** (`7.000đ`, giữ chỗ `PENDING_PAYMENT` trong `10 phút`, mở trong vòng `48h` trước giờ chạy), và **Ví nội bộ F-BUS** (`/api/wallet/me`, nhận hoàn tiền vé lẻ).
3. **Quản lý Chuyến & Tra cứu:** Mô hình `1 Điểm đón → 1 Điểm đến` (từ danh mục `locations`); lọc theo ngày (`Asia/Ho_Chi_Minh`, `UTC+7`) & điểm đón; tự động hỗ trợ **Chuyến dự phòng (`BackupTripService`)** khi hàng chờ đạt ngưỡng `10` người.
4. **Đặt chỗ Atomic & Hàng chờ FIFO:** Khóa `SELECT ... FOR UPDATE` (`PESSIMISTIC_WRITE`) chống vượt sức chứa khi nhiều sinh viên đặt ghế cuối đồng thời; hàng chờ dùng `waitlist_seq` tăng dần bất biến; tự động đôn `#1` khi có người hủy trước khung giờ Boarding.
5. **Cut-off, Điểm vi phạm (Strike) & Đơn mở khóa (Appeals):** Nhắc nhở `T - 60p` (hàng chờ) và `T - 30p` (hạn hủy miễn phạt); hủy muộn sau `T - 30p` hoặc `NO_SHOW` cộng `+1 Strike`; đủ `3 Strike` khóa đặt chỗ online `7 ngày` (vẫn cho Walk-in tại bến nếu có thẻ); sinh viên được gửi đơn xin mở khóa để `ADMIN` duyệt.
6. **Điểm danh QR tại bến & Xuất bến (`DEPARTED`):** Một máy quét camera (`html5-qrcode`) của ĐPV xử lý chung vé `CONFIRMED` và vớt `WAITLISTED` khi còn ghế trống thực tế (`T - 15p` trở đi); hỗ trợ No-show/Hoàn tác, Walk-in bằng MSSV và chốt `DEPARTED`.
7. **Quản trị `/admin` & Audit Log:** CRUD Địa điểm chuẩn, tạo/khóa tài khoản ĐPV, đối soát giao dịch PayOS, duyệt đơn mở khóa Strike, cấu hình `system_configs`, xem Audit Log và thống kê tỷ lệ lấp đầy / doanh thu (`GROUP BY`).

### 1.3 Ngoài phạm vi (Out-of-Scope)
- Theo dõi GPS xe buýt realtime & Google Maps SDK (dùng link Google Maps tĩnh).
- 1 chuyến có nhiều điểm đón phụ dọc đường với sức chứa biến thiên theo chặng.
- Chọn số ghế vật lý trên sơ đồ xe (`1A`, `1B`), hoàn tiền ra tài khoản ngân hàng ngoài, PWA offline cache, SMS/Zalo OA.

---

## 2. Tác nhân & Phân quyền (Actors & RBAC)

| Vai trò | Mô tả | Quyền chính |
|---|---|---|
| **Sinh viên (`STUDENT`)** | Người sử dụng dịch vụ xe buýt | Đăng ký OTP, đăng nhập, mua Thẻ tuần/tháng hoặc Vé lẻ, xem Ví, tra cứu/đặt/hủy chuyến, xem vé QR, nhận thông báo, gửi đơn mở khóa Strike. |
| **Điều phối viên (`COORDINATOR`)** | Nhân sự vận hành tại bến | Tạo/sửa/hủy chuyến (bắt buộc nhập lý do + ghi Audit Log), mở Boarding, quét QR điểm danh & vớt hàng chờ, đánh dấu/hoàn tác No-show, đón Walk-in, chốt `DEPARTED`, kích hoạt thông báo demo. |
| **Quản trị viên (`ADMIN`)** | Quản trị hệ thống | CRUD Địa điểm chuẩn, tạo & bật/tắt tài khoản ĐPV, đối soát PayOS, duyệt/từ chối đơn mở khóa Strike, xem Audit Log, chỉnh `system_configs`, xem thống kê tổng hợp. |

---

## 3. Kiến trúc Hệ thống & Triển khai

- **Frontend (`frontend/` → Vercel):** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS (`qrcode.react`, `html5-qrcode`). URL: `https://fbus-shuttle-reservation.vercel.app`.
- **Backend (`backend/` → Render Docker):** Java 21, Spring Boot 3.4, Spring Security (JWT Bearer), Spring Data JPA, Flyway Migration, `@Scheduled` Cron. URL: `https://fbus-shuttle-reservation.onrender.com`.
- **Database:** PostgreSQL 17/18 (Local dev không Docker; Production trên **Supabase** Session Pooler).
- **External Services:** PayOS API v2 (Webhook + Polling + HMAC-SHA256), Brevo HTTPS API / Gmail SMTP.
- **CI/CD:** GitHub Actions tách 2 workflow độc lập — [ci.yml](../.github/workflows/ci.yml) (chạy `mvn test` với PostgreSQL 17 + `npm run build`) và [cd.yml](../.github/workflows/cd.yml) (kích hoạt Render & Vercel Deploy Hooks sau khi CI pass xanh).

---

## 4. Thiết kế Cơ sở dữ liệu & Máy Trạng Thái

### 4.1 Danh sách 10 Bảng Chính (Flyway Migrations)
1. `users`: thông tin tài khoản, `student_id` (unique), `email` (unique), `password_hash`, `email_verified`, `role`, `wallet_balance`, `strike_count`, `locked_until`, `is_active`, các trường OTP (`otp_hash`, `otp_expires_at`, `otp_attempts`, `otp_sent_at`).
2. `locations`: danh mục điểm đón (`PICKUP_POINT`) và điểm đến (`CAMPUS`), kèm `address_note`, `maps_url`, `is_active`.
3. `monthly_passes`: lịch sử hiệu lực Thẻ tuần/tháng (`valid_from`, `valid_until`, index `(user_id, valid_until DESC)`).
4. `payment_transactions`: giao dịch PayOS (`order_code` unique, `amount`, `purpose`, `reservation_id`, `status`, `checkout_url`, `paid_at`).
5. `trips`: chuyến xe (`origin_id`, `destination_id`, `departure_time`, `capacity`, `status`, `boarding_opened_at`, `waitlist_seq_counter`, `is_backup`, `parent_trip_id`, `cancel_reason`).
6. `reservations`: vé đặt chỗ (`trip_id`, `user_id`, `ticket_code` unique `FBUS-XXXX`, `status`, `entry_type`, `booking_type`, `paid_amount`, `payment_expires_at`, `waitlist_seq`, `boarded_at`, `cancelled_at`, `no_show_at`). Ràng buộc `uq_active_reservation_per_trip` ngăn 1 sinh viên có >1 vé active (`PENDING_PAYMENT`, `CONFIRMED`, `WAITLISTED`, `BOARDED`) trên cùng chuyến.
7. `notifications`: thông báo In-app & trạng thái gửi email (`type`, `title`, `message`, `is_read`, `email_sent`).
8. `audit_logs`: nhật ký vận hành (`actor_id`, `entity_type`, `entity_id`, `action`, `reason`, `old_data`, `new_data`).
9. `strike_appeals`: đơn xin mở khóa Strike (`user_id`, `reason`, `status`, `admin_note`, `reviewed_by`, `reviewed_at`).
10. `system_configs`: cấu hình động (`pass_price=50000`, `weekly_pass_price=15000`, `single_trip_price=7000`, `cutoff_warn_mins=60`, `cutoff_cancel_mins=30`, `boarding_open_mins=15`, `max_strikes=3`, `lock_duration_days=7`, `max_cancel_per_trip=2`, `overlap_window_mins=60`, `pending_payment_mins=10`, `backup_trigger_waitlist_count=10`).

### 4.2 Máy Trạng Thái Vé (`reservation_status`)
```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT : Đặt vé lẻ (giữ chỗ 10p)
    [*] --> CONFIRMED : Đặt bằng Thẻ/Ví (còn ghế)
    [*] --> WAITLISTED : Đặt khi hết ghế (FIFO)
    PENDING_PAYMENT --> CONFIRMED : PayOS PAID
    PENDING_PAYMENT --> EXPIRED : Quá 10p chưa thanh toán
    PENDING_PAYMENT --> CANCELLED : SV tự hủy
    WAITLISTED --> CONFIRMED : Tự động đôn (trước Boarding)
    CONFIRMED --> BOARDED : Quét QR tại bến
    WAITLISTED --> BOARDED : Vớt QR tại cửa xe (giờ Boarding, còn ghế)
    CONFIRMED --> NO_SHOW : ĐPV tick vắng / Xuất bến (+1 Strike)
    NO_SHOW --> BOARDED : Hoàn tác No-show (còn ghế, gỡ Strike)
    CONFIRMED --> CANCELLED : SV hủy (sau T-30p -> +1 Strike) / ĐPV hủy chuyến
    WAITLISTED --> CANCELLED : SV hủy / ĐPV hủy chuyến
    WAITLISTED --> EXPIRED : Xe xuất bến (DEPARTED)
```

---

## 5. Yêu cầu Chức năng & Danh mục API

| Mã | Nhóm chức năng | API Endpoints chính | Quy tắc nghiệp vụ cốt lõi |
|---|---|---|---|
| **FR-01** | Đăng ký OTP & Đăng nhập (`US-01`) | `POST /api/auth/register/request-otp`, `/register/verify-otp`, `/login`, `GET /me`, `POST /logout` | MSSV regex `^[A-Z]{2}\d{6}$`; khóa `1 MSSV ↔ 1 Email`; cooldown OTP 60s, max 5 lần sai; JWT Bearer. |
| **FR-02** | Thẻ Tuần/Tháng, Vé lẻ & Ví (`US-02`) | `POST /api/passes/checkout`, `/webhook`, `GET /status/{orderCode}`, `/me`, `GET /api/wallet/me`, `POST /api/reservations/{id}/pay` | Hủy `PENDING` cũ trước khi tạo mới; verify HMAC-SHA256 webhook & idempotent; cộng dồn ngày nếu thẻ còn hạn. |
| **FR-03** | Tra cứu Chuyến (`US-03`) | `GET /api/trips?date=&origin_id=`, `GET /api/locations` | Lọc theo ngày `UTC+7`; trả `availableSeats`, `waitlistCount`, `myReservation`. |
| **FR-04** | Đặt chỗ Atomic & FIFO (`US-04`) | `POST /api/reservations` | Khóa `FOR UPDATE` trên `users` & `trips`; check thẻ/ví/strike/trùng chuyến/lệch `<60p`/tối đa 2 lần hủy; cấp `FBUS-XXXX`. |
| **FR-05** | Hủy vé & Tự động đôn (`US-05`) | `POST /api/reservations/{id}/cancel` | Khóa `FOR UPDATE` vé & chuyến; sau `T-30p` tính +1 Strike (đủ 3 khóa 7 ngày); auto-promote `#1` trước giờ Boarding. |
| **FR-06** | Vé của tôi & QR (`US-06`) | `GET /api/reservations/my?tab=active\|history` | Tính động `waitlistPosition` bằng `ROW_NUMBER()`; `BOARDED` khóa nút hủy. |
| **FR-07** | Quản lý Chuyến ĐPV & Backup (`US-07`) | `POST /api/trips`, `PATCH /api/trips/{id}`, `POST /api/trips/{id}/cancel` | Chặn giảm capacity `< occupied_count`; khóa sửa khi đã có người `BOARDED`; bắt buộc `reason` + Audit Log; tự hỗ trợ Backup trip. |
| **FR-08** | Điểm danh QR & Xuất bến (`US-08`) | `POST /api/coordinator/trips/{id}/boarding/{open-demo,scan,no-show,undo-no-show,walk-in}`, `/depart`, `GET /roster` | Chặn quét nhầm chuyến; vớt `WAITLISTED` tại cửa xe không hủy vé người chờ khác; Walk-in không chặn Strike; `DEPARTED` chốt sổ. |
| **FR-09** | Thông báo & Nhắc lịch (`US-09`) | `GET /api/notifications`, `POST /api/demo/trigger-reminders` | `@Scheduled` cron 1 phút quét `T-60p`, `T-30p`; hỗ trợ trigger demo; lỗi gửi mail không làm API lỗi 500. |
| **FR-10** | Quản trị `/admin` & Appeals (`US-10`) | `/api/admin/{locations,coordinators,transactions,audit-logs,appeals,configs,stats}`, `POST /api/appeals` | Chặn non-ADMIN (`403`); duyệt Appeal mở khóa `locked_until = NULL`, `strike_count = 0`; thống kê `GROUP BY`. |

---

## 6. Yêu cầu Phi chức năng & Nghiệm thu (NFR & QA)

1. **Toàn vẹn đồng thời (Concurrency):** Bắt buộc vượt qua automated test [ReservationConcurrencyTest.java](../backend/src/test/java/vn/edu/fpt/fbus/ReservationConcurrencyTest.java) — nhiều luồng đồng thời đặt 1 ghế cuối phải cho đúng **1 `CONFIRMED`** và phần còn lại **`WAITLISTED`** (chạy tự động trên CI GitHub Actions).
2. **Múi giờ nhất quán:** Toàn bộ timestamp lưu `TIMESTAMPTZ` (UTC) trong PostgreSQL; hiển thị và lọc ngày thống nhất theo `Asia/Ho_Chi_Minh` (`UTC+7`).
3. **Chống gửi đúp (Idempotency & UI Guard):** Mọi nút hành động trên FE chuyển `disabled` ngay khi bấm; BE khóa transaction `PESSIMISTIC_WRITE` và kiểm tra trạng thái idempotent.
4. **Bảo mật:** Mật khẩu băm BCrypt; JWT ký HMAC-SHA256; không lưu secret trên Git; phân quyền chặn cứng theo role ở `SecurityConfig`.
5. **Khả dụng trên di động:** Giao diện Mobile-first Responsive (`390px`+) hỗ trợ camera quét QR trên trình duyệt điện thoại qua HTTPS (Vercel/Render).
