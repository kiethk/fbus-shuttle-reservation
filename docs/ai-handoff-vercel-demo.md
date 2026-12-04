# F-BUS Shuttle Reservation — Tài liệu Bàn giao Bối cảnh (AI Handoff)

> Tài liệu này tổng hợp toàn bộ kiến trúc hệ thống, nơi deploy, mục tiêu hiện tại (test & demo trên Vercel/Render/Supabase), các thay đổi code vừa thực hiện và danh sách tài khoản theo từng role để một AI khác có thể tiếp nhận công việc ngay lập tức.

---

## 1. Kiến trúc hệ thống & Nơi Deploy

Hệ thống F-BUS gồm **4 thành phần chính**:

| Thành phần | Công nghệ / Thư mục | Local Dev | Production / Cloud |
| :--- | :--- | :--- | :--- |
| **Frontend Web** | Next.js (`frontend/`) | `http://localhost:3000` | **Vercel**: `https://fbus-shuttle-reservation.vercel.app` |
| **Backend API** | Spring Boot + Flyway (`backend/`) | `http://localhost:8080` | **Render**: `https://fbus-shuttle-reservation.onrender.com` |
| **Database** | PostgreSQL + PostGIS | Local PostgreSQL (`5432`) | **Supabase** (Pooler `aws-1-ap-northeast-1.pooler.supabase.com:5432`) |
| **GPS 3D Simulator** | Next.js (`GPS-Bus/`, đã thêm vào `.gitignore`) | `http://localhost:3001` | **Vercel**: `https://gps-bus-xi.vercel.app` |

### Luồng kết nối chính
- **Frontend (Vercel)** gọi API tới **Backend (Render)** qua `NEXT_PUBLIC_API_URL` (trỏ tới `https://fbus-shuttle-reservation.onrender.com` hoặc local `http://localhost:8080`).
- **Frontend (Vercel)** nhúng **GPS-Bus (Vercel)** qua `GpsBusEmbedFrame.tsx` (`DEFAULT_GPS_BUS_URL = "https://gps-bus-xi.vercel.app"`).
- **GPS-Bus** bắn telemetry mỗi 2 giây về `POST /api/telemetry/ping` trên Backend (kèm header/key `fbus-telemetry-dev-key`).
- **Backend (Render)** kết nối tới **Supabase PostgreSQL** và tự động chạy Flyway migrations khi khởi động.

---

## 2. Mục tiêu hiện tại & Quy trình Deploy / Test trên Vercel

### Trạng thái Git hiện tại
- **Branch đang làm việc:** `feat/t08-t11-backend-core`
- **Tình trạng:** Đã sửa xong toàn bộ code Frontend + Backend + Flyway migration ở local, đã pass test local, **chưa commit/push**.
- **Việc cần làm tiếp theo để test trên Vercel:**
  1. Kiểm tra lại `git status`, commit toàn bộ các file đã sửa & migration mới trên `feat/t08-t11-backend-core` và push/merge vào nhánh deploy (`dev` / `main` tùy cấu hình Render & Vercel).
  2. Khi push lên nhánh deploy:
     - **Vercel** sẽ tự động build & deploy lại Frontend (`fbus-shuttle-reservation.vercel.app`).
     - **Render** sẽ tự động build & deploy lại Backend (`fbus-shuttle-reservation.onrender.com`), đồng thời Flyway sẽ tự chạy migration mới `V202612040245__payment_tx_booking_meta.sql` lên Supabase.
     - **GPS-Bus** (`gps-bus-xi.vercel.app`) **không cần sửa hay deploy lại** (đã nằm trong `.gitignore` của repo này).

### Seed Supabase vs Nút `Chuẩn bị chuyến demo (+5p)`
- **Khi cần reset/seed lại toàn bộ dữ liệu demo trên Supabase** (ví dụ DB đang cũ hoặc thiếu bộ user `demo.sv01..16`):
  Chạy từ máy local (PowerShell ở root repo):
  ```powershell
  .\scripts\prepare-demo.ps1 -Target supabase -DbUrl "postgresql://postgres.atgurcehqhrnjqtfeanj:fbus-shuttle-reservation@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres"
  ```
  > Lưu ý: Script `prepare-demo.sql` chạy `INSERT ... ON CONFLICT` và dọn/tạo lại dữ liệu demo cần thiết, không drop database như script reset local (`scripts/reset-local-backend.ps1`).
- **Trong lúc đang demo (hoặc khi đã seed xong và chỉ muốn tạo lại 2 chuyến xe chạy sau +5 phút):**
  Chỉ cần đăng nhập **Admin**, vào tab quản lý chuyến và bấm nút **`Chuẩn bị chuyến demo (+5p)`** (`AdminDemoService`). Hệ thống sẽ tự dọn các chuyến trong khung `[now - 30m, now + 30m]` trên `FB-04-IN` và `FB-01-IN` rồi tạo mới 2 chuyến demo kèm vé test.

### Lưu ý quan trọng về `Xe 17` (`FB-04-IN`)
- Chuyến demo `FB-04-IN` dùng **`Xe 17`**.
- Theo migration:
  - `demo.coordinator05@fpt.edu.vn` được phân công **`Xe 18`** (tuyến `FB-04`).
  - `Xe 17` được gán cho tài khoản `kiethommi@gmail.com` nếu tài khoản này đã đăng ký trong hệ thống; nếu chưa có trên môi trường đang chạy thì `Xe 17` sẽ ở trạng thái chưa phân công cho tới khi Admin gán trực tiếp trên UI (`Danh sách Điều phối viên -> Phân công xe`).

### Test trên điện thoại (nếu cần test local)
- Dùng `set-tunnel.ps1` (đã có trong `.gitignore`) để mở DevTunnel cho local testing trên mobile.

---

## 3. Chi tiết các thay đổi code vừa hoàn thiện (Chưa push)

### Backend (`backend/`)
1. **Pay-First QR cho Sinh viên đặt vé lẻ (không còn trạng thái `PENDING_PAYMENT`):**
   - `src/main/resources/db/migration/V202612040245__payment_tx_booking_meta.sql` (file mới): thêm metadata booking cho `payment_transactions`.
   - `PaymentTransaction.java`, `PassStatusResponse.java`
   - `ReservationController.java`: thêm `POST /api/reservations/qr-checkout`
   - `ReservationService.java`: thêm `validateAndResolveBooking`, `validateForQrBooking`, `finalizeQrPaidBooking` (nếu trong lúc quét QR mà ghế cuối cùng đã bị người khác đặt mất, hệ thống tự động hoàn tiền vào Ví sinh viên).
   - `PassService.java`: thêm `checkoutSingleTripBooking` và cập nhật `completePayment` xử lý `SINGLE_TRIP_BOOKING`.
2. **Walk-in QR + Tiền mặt cho Điều phối viên:**
   - `CoordinatorBoardingController.java`: khôi phục `POST /api/coordinator/trips/{id}/boarding/walk-in-pay`
   - `BoardingService.java`: `walkInPay` hỗ trợ cả QR và tiền mặt (`CASH`), hỗ trợ khách vãng lai (`GUEST`), lên lại xe sau khi đã xuống trạm, và tự động hủy các vé `WAITLISTED` bị trùng lịch.
3. **Routing tính thời gian chờ chặng đầu (`initialWaitMins`):**
   - `RoutingService.java`: cộng thêm `initialWaitMins` vào chặng đầu tiên khi `requestedTime != null || targetDate.equals(LocalDate.now(VN_ZONE))`, giúp chuyến sắp chạy (ví dụ `02:45`) được xếp ưu tiên hơn chuyến chạy sau nhiều giờ (`07:07`), vẫn giữ nguyên pass cho test ngày tương lai (`RoutingServiceTest`).
4. **Chốt vắng mặt nghiêm ngặt theo từng trạm:**
   - `BoardingService.java`: `departStop` gọi `applyStopCutoff(trip, departedStop, now)` khi xe rời mỗi trạm (đánh `NO_SHOW +1 strike`, `EXPIRED` waitlist, nhả ghế; người tới trễ ở trạm sau phải lên theo diện `WALK_IN`).
   - `PerStopBoardingTest.java`: đã cập nhật assertion theo rule mới.
5. **Sửa lỗi Deadlock / FK khi Admin bấm `Chuẩn bị chuyến demo (+5p)`:**
   - `AdminDemoService.java`: thay thế `DELETE FROM trips / trip_telemetry` (trước đó bị deadlock với `GPS-Bus` 2s `POST /api/telemetry/ping` và lỗi FK `notifications_trip_id_fkey`) bằng `cancelTripsCleanly(...)` (chuyển status sang `CANCELLED` + hủy các reservation đang active), đồng thời mở rộng cửa sổ dọn chuyến `[now - 30m, now + 30m]` trên toàn bộ xe thuộc `FB-04-IN` và `FB-01-IN`.
   - `AdminTripScheduleIntegrationTest.java`: pass (`Tests run: 2, Failures: 0, Errors: 0`).

### Frontend (`frontend/`)
- `src/components/booking/BookTripModal.tsx`: thêm tùy chọn thanh toán `"QR"` (inline QR + mock pay + polling trạng thái mỗi 3 giây).
- `src/components/coordinator/WalkInPaymentModal.tsx` & `src/app/coordinator/trips/[id]/boarding/page.tsx`: khôi phục Walk-in QR + Cash với `alightingStopOrder`, bỏ nút dư thừa ở top-bar (`Mở Boarding (Demo)`, `Hoàn thành chuyến`), theo dõi `cutoffDoneStopOrder`.
- `src/components/coordinator/ConfirmedRosterPanel.tsx`: bỏ nút `Lên xe` từng dòng (bắt buộc quét QR hoặc nhập `Mã vé / MSSV`).
- `src/components/coordinator/BoardingStopStepper.tsx`: sửa `stop.locationName` & `key={stop.stopOrder}`, căn lại đường nối (`absolute top-[13px] right-0 left-7`), đặt **`Chốt vắng mặt`** cạnh **`Rời trạm ...` / `Hoàn thành chuyến`**, và **khóa nút `Rời trạm` / `Hoàn thành chuyến` cho tới khi đã bấm `Chốt vắng mặt` ở trạm hiện tại**.
- `src/components/coordinator/MobileDepartBar.tsx`: khôi phục nút `Chốt vắng mặt` trên mobile.
- `src/components/admin/AdminTripsTab.tsx`: thêm spinner `"Đang tạo lại chuyến demo..."`.
- `src/app/layout.tsx`: thêm `suppressHydrationWarning` trên `<body>` (tránh lỗi hydration do extension Grammarly trên Edge).

### Scripts & Config
- `.gitignore`: đã thêm `GPS-Bus/` (cùng với `backend/.env`, `.env*.local`, `set-tunnel.ps1`).
- `scripts/reset-local-backend.ps1` (file mới): script dọn port 8080, drop/create local DB, start `mvn spring-boot:run`, poll `http://localhost:8080/api/health`, rồi chạy `prepare-demo.ps1 -Target local`.

### Kết quả kiểm tra trước bàn giao
- Backend: `cd backend; mvn -B test` -> `Tests run: 25, Failures: 0, Errors: 0, Skipped: 0`
- Frontend: `cd frontend; npx tsc --noEmit` -> exit `0`

---

## 4. Danh sách tài khoản Test đầy đủ theo từng Role

### 1. ADMIN
- **Email:** `admin@fpt.edu.vn`
- **Password:** `Admin@123`

### 2. COORDINATOR (Điều phối viên)
Tất cả các tài khoản dưới đây dùng chung password: **`Demo@123`**

- **Tài khoản ĐPV chuyên dụng cho Demo (quản lý CẢ 2 tuyến demo `FB-04-IN` & `FB-01-IN`):**
  - **Email:** `demo.coordinator@fpt.edu.vn` | **Password:** `Demo@123`
  - **Xe phụ trách:** `Xe 17` (`FB-04-IN`), `Xe 01` (`FB-01-IN`), kèm xe dự phòng `Xe 19`, `Xe 20` (đã seed trong `V202612040720__seed_demo_coordinator.sql` và `scripts/prepare-demo.sql`).

| Email | Password | Tuyến phụ trách | Xe cố định |
| :--- | :--- | :--- | :--- |
| `demo.coordinator@fpt.edu.vn` | `Demo@123` | **Demo (`FB-04-IN` & `FB-01-IN`)** | **`Xe 17`, `Xe 01` (+ `19`, `20`)** |
| `demo.coordinator01@fpt.edu.vn` | `Demo@123` | `FB-01` | `Xe 01` |
| `demo.coordinator02@fpt.edu.vn` | `Demo@123` | `FB-01E` | `Xe 09` |
| `demo.coordinator03@fpt.edu.vn` | `Demo@123` | `FB-02` | `Xe 04` |
| `demo.coordinator04@fpt.edu.vn` | `Demo@123` | `FB-03` | `Xe 06` |
| `demo.coordinator05@fpt.edu.vn` | `Demo@123` | `FB-04` | `Xe 18` *(lưu ý: `Xe 17` gán cho `kiethommi@gmail.com` nếu đã đăng ký)* |
| `demo.coordinator06@fpt.edu.vn` | `Demo@123` | `FB-05` | `Xe 03` |
| `demo.coordinator07@fpt.edu.vn` | `Demo@123` | `FB-06` | `Xe 11` |
| `demo.coordinator08@fpt.edu.vn` | `Demo@123` | `FB-07` | `Xe 12` |
| `demo.coordinator09@fpt.edu.vn` | `Demo@123` | `FB-08` | `Xe 14` |
| `demo.coordinator10@fpt.edu.vn` | `Demo@123` | `FB-09` | `Xe 15` |
| `demo.backup@fpt.edu.vn` | `Demo@123` | Dự phòng | `Xe 19`, `Xe 20` |

> **Lưu ý khi bấm `Chuẩn bị chuyến demo (+5p)`:**
> - Hệ thống ưu tiên chọn xe theo thứ tự **`17 → 19 → 20`** (`FB-04-IN`) và **`01 → 20 → 19`** (`FB-01-IN`).
> - Nếu `Xe 17` hoặc `Xe 01` đang bận ở khung giờ đó (hoặc chuyến trước đã sang `BOARDING`), hệ thống tự fallback sang **`Xe 19` / `Xe 20`** (thuộc **`demo.backup@fpt.edu.vn` / `Demo@123`**).
> - Có thể xem hoặc đổi người giữ xe bất kỳ lúc nào tại **Admin → Danh sách Điều phối viên → Phân công xe**.

### 3. STUDENT (Sinh viên)
Tất cả các tài khoản sinh viên seed sẵn dùng chung password: **`Demo@123`**

#### Bộ seed Flyway (`V202612012000__seed_demo_data.sql`)
- `demo.student01@fpt.edu.vn` .. `demo.student28@fpt.edu.vn` (Password: **`Demo@123`**, MSSV `DM000001` .. `DM000028`): Đang có **vé tháng (active pass)**.
  - *Ngoại lệ:* `demo.student11@fpt.edu.vn` (Password: **`Demo@123`**, `DM000011`): **Hết hạn pass & Ví 0đ**.
- `demo.student29@fpt.edu.vn` (Password: **`Demo@123`**, `DM000029`): Đang có **2 lần vi phạm (2 strikes)**.
- `demo.student30@fpt.edu.vn` (Password: **`Demo@123`**, `DM000030`): Đang bị **khóa tài khoản 7 ngày**.

#### Bộ seed Demo Script (`scripts/prepare-demo.sql`)
- `demo.sv01@fpt.edu.vn` .. `demo.sv16@fpt.edu.vn` (Password: **`Demo@123`**, MSSV `SE180101` .. `SE180116`):
  - **Ví 50.000đ**, **không có vé tháng** (phù hợp test luồng mua vé lẻ bằng Ví hoặc QR).
  - Trong 2 chuyến demo (+5p):
    - `FB-04-IN` (`Xe 17`): có sẵn vé `FBUS-D401` .. `FBUS-D410` và waitlist `FBUS-W401` .. `FBUS-W402`.
    - `FB-01-IN` (`Xe 01`): có sẵn vé `FBUS-D101` .. `FBUS-D106` và waitlist `FBUS-W101` .. `FBUS-W102`.

---

## 5. Quy tắc bắt buộc cho AI tiếp theo (`AGENTS.md` & Quy trình)

1. **Quy tắc giao diện Sinh viên (`AGENTS.md`):**
   - **Không bao giờ nhắc tên vendor thanh toán** (`PayOS`, `VietQR`) trên màn hình, modal, thông báo hay lỗi dành cho sinh viên — chỉ dùng tiếng Việt tự nhiên như *"Chuyển khoản QR"* hoặc *"Thanh toán chuyển khoản"*.
   - **Không bao giờ lộ thuật ngữ nội bộ / kỹ thuật** (`T-30`, `ETA`, `Dijkstra`, `Trade-off`, mã tuyến nội bộ như `FB-03-IN`, tọa độ `lat/lng`, hay chi phí nhiên liệu xe) trên UI sinh viên — dùng tiếng Việt tự nhiên (ví dụ: *"trong vòng 30 phút trước giờ xe chạy"*, *"1 lần vi phạm"*, *"Nhanh nhất"*, *"Rẻ nhất"*).
2. **GitHub Project #5 Sync (`AGENTS.md`):**
   - Khi một PR giải quyết issue được merge vào `dev`, cập nhật ngay item tương ứng trên GitHub Project #5 (`kiethk/projects/5`) sang `Done` (hoặc `In progress`) và close issue đã hoàn thành.
3. **Kiểm tra trước khi commit/push:**
   - Backend: `cd backend; mvn -B test`
   - Frontend: `cd frontend; npx tsc --noEmit`
