# Kế Hoạch Chia Task & Tiến Độ — F-BUS Shuttle Reservation (`docs/ba/04-tasks.md`)

> Nguồn: [01-brief.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/01-brief.md), [02-flows.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/02-flows.md), [03-spec.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/03-spec.md).
> Stack: **FE** Next.js (App Router, Tailwind CSS → Vercel) | **BE** Java Spring Boot 3 (Maven, JPA, `@Scheduled` → Render) | **DB** PostgreSQL (local dev không Docker, deploy Render PostgreSQL).

---

## 1. Giả định Đội ngũ & Thời gian (Team & Timeline Assumptions)

- **Thời gian thực thi:** ~3.5 ngày làm việc thực tế (tối T2 30/11 → chiều T5 03/12 đóng băng code; sáng T6 04/12 demo/bảo vệ).
- **Nhân sự (5 thành viên):**
  - **Bạn (BA/PM/Fullstack):** Kiến trúc monorepo, DB schema, transaction `FOR UPDATE` (`PESSIMISTIC_WRITE`), State Machine, PayOS, Deploy & Concurrency test. (~22h)
  - **Phúc (BE chính — Spring Boot):** Auth Email OTP, Trip CRUD, Boarding/No-show/Depart, Notification & `@Scheduled` cron + SMTP, Audit Log. (~22h)
  - **Tùng (BE phụ — Data Analyst):** SQL DDL + Seed Data chuẩn, API đọc/CRUD nhẹ (`GET /trips`, `GET /notifications`, `/admin` locations/transactions/appeals/configs/stats `GROUP BY`), script concurrency & checklist test tay. (~18h)
  - **Thành (FE — Sinh viên):** Auth UI, Mua Thẻ tháng PayOS QR, Tra cứu chuyến, Đặt/Hủy vé, Vé của tôi + QR, Chuông thông báo, Đơn xin mở khóa Strike. (~20h)
  - **Kỳ (FE — Điều phối viên & Admin):** Quản lý chuyến ĐPV, Danh sách điểm danh + Quét QR Camera (`html5-qrcode`) + Vớt Waitlist/Walk-in + Xuất bến, Trang `/admin` đa tab. (~20h)

---

## 2. Mục tiêu Theo Ngày (Day-by-Day Milestone Plan)

| Mốc | Mục tiêu cốt lõi | Kết quả kiểm chứng cuối ngày |
|---|---|---|
| **Ngày 1 (T2 tối – T3 01/12)** | **Foundation & Contracts:** Dựng monorepo (`apps/web`, `apps/api`), chạy PostgreSQL DDL + Seed Data, xong Auth OTP (`US-01`), khung FE layout + Auth UI. | Đăng nhập được bằng MSSV/Email OTP (`STUDENT` / `COORDINATOR` / `ADMIN`), DB có dữ liệu mẫu 30 SV + 6 chuyến. |
| **Ngày 2 (T4 02/12)** | **Core Loop:** Xong Mua thẻ PayOS (`US-02`), Tra cứu chuyến (`US-03`), Đặt chỗ `FOR UPDATE` + Hàng chờ FIFO (`US-04`), Hủy vé + Strike (`US-05`), Quản lý chuyến ĐPV (`US-07`), toàn bộ màn hình SV. | SV mua thẻ (hoặc sandbox), đặt ghế cuối, hủy vé thấy #1 tự đôn; ĐPV tạo/sửa/hủy chuyến. |
| **Ngày 3 (T5 03/12 sáng)** | **Operations & Admin:** Xong Boarding QR/No-show/Walk-in/Xuất bến (`US-08`), Notification + Cron + Demo trigger (`US-09`), Trang `/admin` + Appeals (`US-10`), Concurrency automated test. | ĐPV quét QR camera điểm danh, vớt waitlist, chốt `DEPARTED`; Test concurrency pass 100%. |
| **Ngày 4 (T5 03/12 chiều)** | **Code Freeze, Deploy & Dry-run:** Deploy Vercel + Render, test PayOS webhook thật + camera điện thoại qua HTTPS, chạy trọn kịch bản demo 5 phút, đóng băng code lúc 17:00. | Link production HTTPS chạy mượt; chuẩn bị sẵn tài khoản + kịch bản dự phòng cho T6 04/12. |

---

## 3. Bảng Phân Công Chi Tiết (Task Breakdown)

### A. Hạ tầng, DB & Core Transaction (Bạn)
| ID | Story | Role | Task | Priority | Depends On | Est (h) | Done Criteria |
|---|---|---|---|---|---|---|---|
| `T-01` | Infra | BE/FE | Khởi tạo monorepo `apps/web` (Next.js + Tailwind) & `apps/api` (Spring Boot 3 + JPA + PostgreSQL driver + CORS + `UTC+7` config) | `P0` | — | 3h | Local chạy được cả FE (`:3000`) & BE (`:8080`), kết nối PostgreSQL local thành công |
| `T-02` | All | DB | Viết `schema.sql` (10 tables, enums, `uq_active_reservation_per_trip`, `idx_passes_user_valid`, `system_configs` seed) | `P0` | `T-01` | 2h | Chạy `schema.sql` trên PostgreSQL không lỗi; khớp 100% DDL `03-spec.md` |
| `T-03` | `US-02` | BE | Tích hợp PayOS (`POST /api/passes/checkout`, `POST /api/passes/webhook`, `GET /api/passes/status/{orderCode}`, `GET /api/passes/me`) | `P0` | `T-02` | 5h | `AC-1..4` US-02 pass: hủy `PENDING` cũ, webhook idempotent, cộng dồn +30 ngày |
| `T-04` | `US-04` | BE | API Đặt chỗ Atomic `POST /api/reservations` (`PESSIMISTIC_WRITE` trên `users` & `trips`, check thẻ/strike/trùng giờ/2 lần hủy, sinh `FBUS-XXXX`, `CONFIRMED`/`WAITLISTED`) | `P0` | `T-02` | 5h | `AC-1..8` US-04 pass; 2 request ghế cuối → 1 `CONFIRMED` + 1 `WAITLISTED #1` |
| `T-05` | `US-05` | BE | API Hủy vé & Tự động đôn `POST /api/reservations/{id}/cancel` (`FOR UPDATE` reservation+trip, check T-30p Strike/khóa 7 ngày, auto-promote trước Boarding) | `P0` | `T-04` | 4h | `AC-1..6` US-05 pass; double-cancel trả `409`; hủy trong giờ Boarding không đôn |
| `T-06` | All | QA/DevOps | Viết automated concurrency test (`US-04 AC-3`) + Deploy Render (BE+PG) & Vercel (FE) + cấu hình PayOS Webhook HTTPS | `P0` | `T-03..T-05` | 3h | Script bắn 10 thread đặt ghế cuối pass 100%; URL production chạy ổn định |

### B. Backend Nghiệp vụ & Thông báo (Phúc)
| ID | Story | Role | Task | Priority | Depends On | Est (h) | Done Criteria |
|---|---|---|---|---|---|---|---|
| `T-07` | `US-01` | BE | Auth Email OTP (`POST /api/auth/request-otp`, `verify-otp`, `logout`, `me`): khóa `1 MSSV ↔ 1 Email`, cooldown 60s, max 5 lần sai, `HttpOnly` cookie JWT + RBAC filter | `P0` | `T-02` | 5h | `AC-1..4` US-01 pass; Admin/ĐPV login bằng email OTP; log fallback nếu SMTP lỗi |
| `T-08` | `US-06` | BE | API Vé của tôi `GET /api/reservations/my?tab=active\|history` (tính động `waitlistPosition` bằng `ROW_NUMBER()`, `canCancel`, `cancelDeadline`) | `P0` | `T-04` | 2h | `AC-1..2` US-06 pass; `BOARDED` trả `canCancel: false` |
| `T-09` | `US-07` | BE | CRUD Chuyến ĐPV (`POST /api/trips`, `PATCH /api/trips/{id}`, `POST /api/trips/{id}/cancel`): check capacity/boarded, đôn hàng chờ khi tăng ghế, Audit Log + thông báo trùng lịch | `P0` | `T-07` | 5h | `AC-1..4` US-07 pass; ghi đủ `audit_logs`; hủy chuyến 0 Strike |
| `T-10` | `US-08` | BE | API Boarding & Xuất bến (`open-demo`, `scan`, `no-show`, `undo-no-show`, `walk-in`, `depart`, `roster`): State Machine chặt chẽ, vớt waitlist, walk-in không chặn strike | `P0` | `T-04, T-09` | 6h | `AC-1..7` US-08 pass; quét nhầm chuyến báo `400`; `DEPARTED` chốt sổ đúng |
| `T-11` | `US-09` | BE | Service Notification + SMTP (`JavaMailSender`) + `@Scheduled` cron 1 phút (T-60p, T-30p) + `POST /api/demo/trigger-reminders` | `P0` | `T-07` | 4h | `AC-1..3` US-09 pass; SMTP fail không làm API 500 (`email_sent = false`) |

### C. SQL, Seed Data, Admin APIs & QA (Tùng)
| ID | Story | Role | Task | Priority | Depends On | Est (h) | Done Criteria |
|---|---|---|---|---|---|---|---|
| `T-12` | All | DB | Viết `seed.sql` chuẩn demo (1 Admin, 2 ĐPV, 30 SV có đủ case: còn thẻ/hết thẻ/2 strike/bị khóa, 4 locations, 8 trips, vé mẫu + 1 chuyến còn 1 ghế cuối) | `P0` | `T-02` | 3h | Chạy `seed.sql` sạch, có dữ liệu test ngay cho cả FE và buổi demo T6 |
| `T-13` | `US-03` | BE | API Tra cứu chuyến `GET /api/trips?date=&origin_id=` (tính `availableSeats`, `waitlistCount`, `myReservation`, lọc theo `UTC+7`) + `GET /api/notifications` | `P0` | `T-07, T-12` | 3h | `AC-1..2` US-03 pass; trả đúng giờ `UTC+7` và trạng thái `myReservation` |
| `T-14` | `US-10` | BE | API Admin CRUD Địa điểm (`/api/admin/locations`), ĐPV (`/api/admin/coordinators`), Cấu hình (`/api/admin/configs`) | `P1` | `T-07` | 4h | `AC-1` US-10 pass; chặn non-ADMIN (`403`); tạo ĐPV login được bằng OTP |
| `T-15` | `US-10` | BE | API Đối soát PayOS (`/api/admin/transactions`), Audit Log (`/api/admin/audit-logs`), Appeals (`POST /api/appeals`, `POST /api/admin/appeals/{id}/review`) + Query thống kê `GROUP BY` | `P1` | `T-07` | 4h | `AC-2..4` US-10 pass; duyệt appeal mở khóa `locked_until = NULL`, `strike_count = 0` |
| `T-16` | All | QA | Chạy checklist test tay toàn bộ 10 US + kiểm tra toàn vẹn DB (không double booking, `waitlist_seq` liên tục) trước Code Freeze | `P0` | `T-06..T-15` | 4h | Checklist 100% `PASS`, không còn bug `P0` |

### D. Frontend — Sinh viên (Thành)
| ID | Story | Role | Task | Priority | Depends On | Est (h) | Done Criteria |
|---|---|---|---|---|---|---|---|
| `T-17` | `US-01` | FE | Trang Đăng nhập (`/login`): form MSSV + Email (ẩn/mask khi SV cũ), nhập OTP 6 số, đếm ngược cooldown 60s, điều hướng theo role | `P0` | `T-01` | 3h | Đăng nhập mượt trên mobile & desktop; lỗi 429/403 hiển thị rõ ràng |
| `T-18` | `US-02` | FE | Trang / Modal Thẻ tháng (`/pass`): hiển thị hạn thẻ, nút Mua/Gia hạn PayOS QR, polling 3s tự cập nhật trạng thái khi `PAID` | `P0` | `T-03, T-17` | 4h | Quét QR xong màn hình tự chuyển "Thẻ đang hoạt động" không cần F5 |
| `T-19` | `US-03, US-04` | FE | Trang Tra cứu & Đặt chuyến (`/trips`): chọn ngày/điểm đón, badge ghế trống/hàng chờ, modal đặt vé + disable nút chống double-submit | `P0` | `T-04, T-13` | 5h | Hiện đúng "Đã đặt" nếu có vé; đặt thành công chuyển sang thẻ vé hoặc báo lỗi 409/403 rõ |
| `T-20` | `US-05, US-06` | FE | Trang Vé của tôi (`/my-tickets`): tab Active/History, hiển thị QR Code (`qrcode.react`) + mã `FBUS-XXXX` + hạng `#N`, nút Hủy kèm cảnh báo Strike | `P0` | `T-05, T-08` | 5h | QR sắc nét quét được bằng camera; vé `BOARDED` ẩn nút Hủy |
| `T-21` | `US-09, US-10E` | FE | Chuông thông báo In-app + Modal gửi đơn xin mở khóa Strike (`/api/appeals`) khi SV bị khóa 7 ngày | `P0` | `T-11, T-15` | 3h | Đọc thông báo đánh dấu đã đọc; SV bị khóa thấy banner + gửi được 1 đơn `PENDING` |

### E. Frontend — Điều phối viên & Admin (Kỳ)
| ID | Story | Role | Task | Priority | Depends On | Est (h) | Done Criteria |
|---|---|---|---|---|---|---|---|
| `T-22` | `US-07` | FE | Trang Quản lý chuyến ĐPV (`/coordinator`): danh sách chuyến theo ngày, modal Tạo/Sửa (bắt buộc nhập lý do) + Hủy chuyến + nút Trigger Demo T-60p/T-30p | `P0` | `T-09, T-17` | 5h | ĐPV tạo/sửa/hủy chuyến mượt; lỗi giảm capacity dưới số đã đặt hiển thị rõ |
| `T-23` | `US-08` | FE | Màn hình Boarding (`/coordinator/trips/[id]`): Thanh đối chiếu realtime (`Đã lên / Đã có chỗ / Sức chứa`), nút "Mở Boarding (Demo)", nút "Xe đã xuất bến" | `P0` | `T-10, T-22` | 4h | Bật Boarding mở khóa nút No-show/Vớt chỗ; Xuất bến cập nhật UI ngay |
| `T-24` | `US-08` | FE | Camera Quét QR (`html5-qrcode`) + ô nhập mã vé/MSSV dự phòng + danh sách `CONFIRMED` (tick No-show / Hoàn tác) + danh sách `WAITLISTED` + modal Walk-in | `P0` | `T-10, T-23` | 6h | Quét QR trên điện thoại ra tiếng/màu xanh (lên xe) hoặc đỏ (sai chuyến/đủ chỗ) |
| `T-25` | `US-10` | FE | Trang Quản trị `/admin` (1 màn hình đa tab: Điểm đón, ĐPV, Giao dịch PayOS, Đơn mở khóa Strike, Audit Log, Cấu hình + thẻ số liệu thống kê) | `P1` | `T-14, T-15` | 5h | Admin CRUD điểm đón/ĐPV, duyệt/từ chối appeal, xem audit log & doanh thu |

---

## 4. Critical Path & Lưu ý Song song (Parallelization)

- **Critical Path (Đường găng không được trễ):**
  `T-01 (Khung Repo)` → `T-02 (DDL)` → `T-07 (Auth OTP)` → `T-04 (Đặt chỗ FOR UPDATE)` → `T-10 (Boarding)` → `T-06 (Deploy & Concurrency Test)`.
- **Chạy song song ngay từ Ngày 1:**
  - Trong lúc **Bạn + Phúc** dựng `T-01`, `T-02`, `T-07`, thì **Thành** (`T-17`) và **Kỳ** (`T-22` layout) dựng UI ngay theo JSON contract trong [03-spec.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/03-spec.md) dùng mock data tạm, nối API thật vào Ngày 2.
  - **Tùng** viết `T-12` (`seed.sql`) ngay sau khi có `T-02` để cả team có dữ liệu test chung.
- **Nếu quá tải vào chiều T5 (03/12):** Cắt nhẹ phần biểu đồ/thống kê nâng cao trong `T-15`/`T-25` (chỉ giữ số tổng đếm đơn giản), giữ nguyên 100% các task `P0`.

---

## 5. Kiểm tra Hoàn thành (Completion Check)

- ✅ Mọi User Story `P0` (`US-01` → `US-09`) đều có đủ task BE + FE + QA verification (`T-06`, `T-16`).
- ✅ Tổng khối lượng 25 tasks (~102h chia cho 5 người ≈ 18–22h/người), vừa khít 3.5 ngày sprint tới hạn chót chiều Thứ Năm 03/12.
