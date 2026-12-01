# F-BUS Shuttle Reservation — Hướng Dẫn Cài Đặt & Chạy Dự Án

Hệ thống đặt chỗ và điểm danh xe buýt F-BUS.

## Cấu trúc thư mục

```text
fbus-shuttle-reservation/
├── backend/         # Java 21 + Spring Boot 3 + Flyway + PostgreSQL
├── frontend/        # Next.js (App Router) + TypeScript + Tailwind CSS
└── docs/
    ├── ba/          # Tài liệu nghiệp vụ, API spec & bảng chia task
    └── diagrams/    # Sơ đồ kiến trúc (draw.io)
```

---

## 1. Phần mềm cần cài sẵn (không dùng Docker)

| Công cụ | Phiên bản tối thiểu | Kiểm tra trên Terminal |
|---|---|---|
| **Git** | Mới nhất | `git --version` |
| **JDK (Java)** | **21** trở lên | `java -version` |
| **Apache Maven** | **3.9+** | `mvn -v` |
| **Node.js** | **20+** (kèm `npm`) | `node -v` |
| **PostgreSQL** | **15+** (dùng pgAdmin 4, DBeaver hoặc `psql` tùy ý) | Kết nối được DB |

---

## 2. Clone Repo

```bash
git clone https://github.com/kiethk/fbus-shuttle-reservation.git
cd fbus-shuttle-reservation
```

---

## 3. Tạo Database PostgreSQL

1. Mở **pgAdmin 4** hoặc **DBeaver** → kết nối tới Server PostgreSQL trên máy bạn.
2. Tạo một database mới tên là **`fbus`** (hoặc chạy lệnh SQL: `CREATE DATABASE fbus;`).
3. Ghi nhớ **Port** (thường là `5432` hoặc `5434`) và **Password** của user `postgres` trên máy bạn để điền ở Bước 4.

*(Lưu ý: Bạn **không cần** tự chạy script tạo bảng thủ công. Khi chạy Backend ở Bước 4, Flyway sẽ tự động tạo toàn bộ 10 bảng và tài khoản Admin mẫu).*

---

## 4. Cài đặt & Chạy Backend (`backend/`)

### Bước 4.1: Tạo file biến môi trường `.env`
Trong thư mục `backend/`, copy file `.env.example` thành một file mới tên là **`.env`** (tuyệt đối không commit file `.env` lên GitHub):

- **Windows (PowerShell):**
  ```powershell
  cd backend
  Copy-Item .env.example .env
  ```
- **macOS / Linux:**
  ```bash
  cd backend
  cp .env.example .env
  ```

### Bước 4.2: Điền thông tin vào `backend/.env`
Mở `backend/.env` bằng VS Code và sửa các giá trị đúng với máy bạn:

```env
DB_HOST=localhost
DB_PORT=5432                  # Đổi thành 5434 nếu PostgreSQL máy bạn chạy cổng 5434
DB_NAME=fbus
DB_USER=postgres
DB_PASSWORD=mat_khau_postgres_cua_ban

MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=email_cua_ban@gmail.com
MAIL_PASSWORD=app_password_16_ky_tu_khong_dau_cach

JWT_SECRET=fbus-dev-super-secret-key-change-in-prod-at-least-32-bytes
CORS_ORIGINS=http://localhost:3000
```

**Cách lấy `MAIL_PASSWORD` (Gmail App Password để gửi OTP):**
1. Vào Google Account → **Bảo mật (Security)** → bật **Xác minh 2 bước (2-Step Verification)**.
2. Truy cập `https://myaccount.google.com/apppasswords` → tạo App Password mới đặt tên `FBUS`.
3. Copy chuỗi 16 ký tự hiện ra, **xóa hết khoảng trắng** rồi dán vào `MAIL_PASSWORD=`.

### Bước 4.3: Chạy Backend
Tại thư mục `backend/`:

```bash
mvn spring-boot:run
```

Khi thấy dòng `Started FbusApiApplication in ... seconds`, mở trình duyệt vào `http://localhost:8080/api/health`. Nếu trả về `{"status":"ok", ...}` là Backend + PostgreSQL đã chạy thành công.

---

## 5. Cài đặt & Chạy Frontend (`frontend/`)

Mở một **Terminal mới**, đứng ở thư mục gốc `fbus-shuttle-reservation/`:

```bash
cd frontend
npm install
```

Tạo file `.env.local` từ `.env.local.example`:
- **PowerShell:** `Copy-Item .env.local.example .env.local`
- **macOS / Linux:** `cp .env.local.example .env.local`

Chạy Frontend:

```bash
npm run dev
```

Mở trình duyệt vào **`http://localhost:3000/login`**.

---

## 6. Kiểm tra nhanh sau khi chạy

1. **Đăng nhập Admin mặc định:**
   - Tài khoản: `admin@fpt.edu.vn`
   - Mật khẩu: `Admin@123`
   - Vào được trang `/admin` để tạo tài khoản Điều phối viên (ĐPV).
2. **Đăng ký Sinh viên mới:**
   - Chuyển sang tab **Đăng ký (SV)** → nhập MSSV (2 chữ + 6 số, vd: `CE180001`), Email thật của bạn, Họ tên, Mật khẩu → kiểm tra hộp thư Gmail lấy mã OTP 6 số để kích hoạt.

### Tài khoản & dữ liệu demo

Flyway tự tạo dữ liệu demo khi khởi động lần đầu trên database mới: 30 sinh viên, 2 điều phối viên, 4 địa điểm, 8 chuyến và các vé mẫu. Mật khẩu của các tài khoản demo bên dưới là `Demo@123`:

| Tài khoản | Email / MSSV | Trạng thái |
|---|---|---|
| Sinh viên | `demo.student01@fpt.edu.vn` / `DM000001` | Thẻ còn hạn |
| Sinh viên | `demo.student11@fpt.edu.vn` / `DM000011` | Thẻ hết hạn |
| Sinh viên | `demo.student29@fpt.edu.vn` / `DM000029` | 2 Strike |
| Sinh viên | `demo.student30@fpt.edu.vn` / `DM000030` | Đang bị khóa |
| Điều phối viên | `demo.coordinator01@fpt.edu.vn` | Đang hoạt động |

Admin mẫu tiếp tục dùng `admin@fpt.edu.vn` / `Admin@123`. Không dùng các tài khoản demo để thay thế dữ liệu production.

Checklist test nghiệm thu và truy vấn kiểm tra toàn vẹn DB nằm tại [docs/qa/t16-checklist.md](docs/qa/t16-checklist.md).

---

## 7. Quy trình làm việc cho thành viên

Trước khi code, đọc kỹ 4 tài liệu trong `docs/ba/`:
1. [01-brief.md](docs/ba/01-brief.md) — Mục tiêu & phạm vi MVP
2. [02-flows.md](docs/ba/02-flows.md) — Luồng nghiệp vụ & State Machine
3. [03-spec.md](docs/ba/03-spec.md) — Database Schema & API Contracts chi tiết
4. [04-tasks.md](docs/ba/04-tasks.md) — Bảng phân công task theo ngày

**Khi bắt đầu làm một task (ví dụ `T-08`) — luôn tách nhánh từ `dev`:**
```bash
git checkout dev
git pull origin dev
git checkout -b feat/t08-my-tickets
```
Code xong → test chạy ổn → `git push origin feat/t08-my-tickets` và tạo Pull Request vào **`dev`** *(không push/PR thẳng vào `main`; `main` chỉ dùng để release/demo)*.

---

## 8. Quy ước cấu trúc thư mục & Code (BE & FE)

### Backend (`backend/src/main/java/vn/edu/fpt/fbus/`) — Chia theo Feature + Sub-package chuẩn
```text
vn/edu/fpt/fbus/
├── auth/          # controller/, dto/, service/
├── user/          # entity/, enums/, repository/
├── pass/          # controller/, entity/, enums/, repository/, service/
├── trip/          # controller/, entity/, enums/, repository/, service/, dto/
├── reservation/   # controller/, entity/, enums/, repository/, service/, dto/
├── notification/  # controller/, entity/, repository/, service/
├── admin/         # controller/, entity/, enums/, repository/, service/, dto/
├── security/      # JwtService, JwtAuthFilter, SecurityConfig
└── common/        # ApiException, GlobalExceptionHandler
```
- **Mỗi feature chia rõ 6 thư mục con (khi cần):** `controller/` → `service/` → `repository/` + `entity/` + `enums/` + `dto/`.
- **Xử lý lỗi:** Throw `new ApiException(HttpStatus.XXX, "Thông báo tiếng Việt")` để trả JSON chuẩn `{"error": "..."}`.
- **Database Migration (Flyway):** Tạo file mới trong `backend/src/main/resources/db/migration/` theo tên `VyyyyMMddHHmm__ten_ngan.sql` (vd: `V202612010900__add_trips_index.sql`). **Không sửa file `V...` cũ.**

### Frontend (`frontend/src/`)
```text
src/
├── app/           # Pages theo route (/login, /trips, /my-tickets, /pass, /coordinator, /admin)
├── components/    # Component dùng chung (Navbar, Modal, QrScanner, TripCard...)
└── lib/           # apiFetch, auth helper, format giờ UTC+7
```
- **Gọi API:** Luôn dùng `apiFetch(...)` trong `src/lib/api.ts` (tự động gắn header `Authorization: Bearer <token>`).
- **Chống bấm đúp:** Mọi button hành động (`Đặt chỗ`, `Hủy vé`, `Lưu`, `Gửi`) bắt buộc `disabled={loading}` khi đang xử lý.

---

## 9. CI/CD & Môi trường Deploy

- **CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)):** Tự động chạy mỗi khi `push` hoặc tạo PR vào `dev` / `main`:
  - `backend`: Khởi tạo PostgreSQL 17, chạy Flyway + `mvn -B test` (`ReservationConcurrencyTest`).
  - `frontend`: Chạy `npm ci` + `npm run build`.
- **CD ([.github/workflows/cd.yml](.github/workflows/cd.yml)):** Tự động chạy sau khi CI pass xanh trên `push` vào `dev` / `main`, gọi `RENDER_DEPLOY_HOOK` & `VERCEL_DEPLOY_HOOK`:
  - **Frontend (Vercel):** `https://fbus-shuttle-reservation.vercel.app`
  - **Backend (Render + Supabase):** `https://fbus-shuttle-reservation.onrender.com`

---

## 10. Lỗi thường gặp

- **`Connection refused` khi chạy Backend:** Kiểm tra PostgreSQL service đã bật chưa và `DB_PORT` trong `backend/.env` có đúng với port PostgreSQL trên máy bạn không (`5432` hay `5434`).
- **`database "fbus" does not exist`:** Chưa tạo database tên `fbus` trong pgAdmin 4 (xem Bước 3).
- **Lỗi `Port 8080 was already in use`:** Có ứng dụng khác đang dùng cổng `8080`, tắt ứng dụng đó hoặc thêm `PORT=8081` vào `backend/.env` và đổi `NEXT_PUBLIC_API_URL=http://localhost:8081` trong `frontend/.env.local`.
- **Lỗi không gửi được OTP:** Kiểm tra lại `MAIL_USERNAME` và `MAIL_PASSWORD` (phải là App Password 16 ký tự viết liền, không phải mật khẩu Gmail thường).
