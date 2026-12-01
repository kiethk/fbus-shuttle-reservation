# Đặc Tả Kỹ Thuật Chi Tiết — F-BUS Shuttle Reservation (`docs/ba/03-spec.md`)

> Nguồn: [01-brief.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/01-brief.md) & [02-flows.md](file:///d:/Workspace/fbus-shuttle-reservation/docs/ba/02-flows.md).
> Mọi timestamp lưu `TIMESTAMPTZ` (UTC), hiển thị & lọc theo `Asia/Ho_Chi_Minh` (`UTC+7`).

---

## Phần A — SQL DDL (PostgreSQL)

```sql
-- ========== EXTENSIONS ==========
CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- gen_random_uuid()

-- ========== ENUMS ==========
CREATE TYPE user_role        AS ENUM ('STUDENT', 'COORDINATOR', 'ADMIN');
CREATE TYPE location_kind    AS ENUM ('PICKUP_POINT', 'CAMPUS');
CREATE TYPE trip_status      AS ENUM ('OPEN', 'DEPARTED', 'CANCELLED');
CREATE TYPE reservation_status AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'WAITLISTED', 'BOARDED', 'CANCELLED', 'NO_SHOW', 'EXPIRED');
CREATE TYPE entry_type       AS ENUM ('BOOKED', 'WALK_IN');
CREATE TYPE payment_status   AS ENUM ('PENDING', 'PAID', 'CANCELLED');
CREATE TYPE appeal_status    AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- ========== TABLES ==========

-- 1. users
CREATE TABLE users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id     VARCHAR(20) UNIQUE,          -- NULL cho COORDINATOR/ADMIN
  email          VARCHAR(255) NOT NULL UNIQUE,
  full_name      VARCHAR(100) NOT NULL,
  role           user_role NOT NULL DEFAULT 'STUDENT',
  strike_count   INT NOT NULL DEFAULT 0,
  locked_until   TIMESTAMPTZ,                 -- NULL = không bị khóa
  is_active      BOOLEAN NOT NULL DEFAULT true,
  wallet_balance INT NOT NULL DEFAULT 0,      -- Số dư Ví nội bộ F-BUS (VNĐ)
  password_hash  VARCHAR(255),                -- BCrypt hash
  email_verified BOOLEAN NOT NULL DEFAULT false,
  -- OTP (gộp trực tiếp, dùng khi SV đăng ký tài khoản)
  otp_hash       VARCHAR(128),                -- bcrypt/SHA-256, NULL khi chưa gửi
  otp_expires_at TIMESTAMPTZ,                 -- NOW() + 5 min
  otp_attempts   INT NOT NULL DEFAULT 0,      -- max 5, reset khi gửi OTP mới
  otp_sent_at    TIMESTAMPTZ,                 -- dùng kiểm cooldown 60 giây
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. locations (điểm đón & trường)
CREATE TABLE locations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         VARCHAR(100) NOT NULL UNIQUE,
  kind         location_kind NOT NULL,      -- 'PICKUP_POINT' | 'CAMPUS'
  address_note TEXT,                        -- "Cổng chính đối diện nhà bảo vệ"
  maps_url     TEXT,                        -- Google Maps static link
  is_active    BOOLEAN NOT NULL DEFAULT true,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. monthly_passes (thẻ tháng)
CREATE TABLE monthly_passes (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id),
  valid_from TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_passes_user_valid ON monthly_passes (user_id, valid_until DESC);

-- 4. payment_transactions (PayOS)
CREATE TABLE payment_transactions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id),
  order_code   BIGINT NOT NULL UNIQUE,      -- PayOS order code
  amount       INT NOT NULL,                -- VNĐ
  status       payment_status NOT NULL DEFAULT 'PENDING',
  checkout_url TEXT,
  paid_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. trips (chuyến xe)
CREATE TABLE trips (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_id             UUID NOT NULL REFERENCES locations(id),
  destination_id        UUID NOT NULL REFERENCES locations(id),
  departure_time        TIMESTAMPTZ NOT NULL,
  capacity              INT NOT NULL CHECK (capacity > 0),
  status                trip_status NOT NULL DEFAULT 'OPEN',
  boarding_opened_at    TIMESTAMPTZ,        -- set khi ĐPV bật Boarding / Demo
  waitlist_seq_counter  INT NOT NULL DEFAULT 0,
  cancel_reason         TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_different_locations CHECK (origin_id <> destination_id)
);

-- 6. reservations (vé)
CREATE TABLE reservations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id      UUID NOT NULL REFERENCES trips(id),
  user_id      UUID NOT NULL REFERENCES users(id),
  ticket_code  VARCHAR(20) NOT NULL UNIQUE, -- 'FBUS-XXXX'
  status       reservation_status NOT NULL,
  entry_type   entry_type NOT NULL DEFAULT 'BOOKED',
  waitlist_seq INT,                         -- set khi WAITLISTED; monotonic
  boarded_at   TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  no_show_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Chống đặt trùng: 1 SV chỉ có 1 vé active / chuyến
CREATE UNIQUE INDEX uq_active_reservation_per_trip
  ON reservations (trip_id, user_id)
  WHERE status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED');

-- 7. notifications
CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id),
  trip_id    UUID REFERENCES trips(id),
  type       VARCHAR(30) NOT NULL,          -- PROMOTED | WAITLIST_WARN_60 | REMINDER_30 | SCHEDULE_CHANGE | TRIP_CANCELLED | STRIKE_LOCKED | APPEAL_RESULT
  title      VARCHAR(200) NOT NULL,
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  email_sent BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. audit_logs
CREATE TABLE audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID NOT NULL REFERENCES users(id),
  entity_type VARCHAR(50) NOT NULL,         -- 'trip' | 'user' | 'config' | 'appeal'
  entity_id   UUID NOT NULL,
  action      VARCHAR(50) NOT NULL,         -- 'CREATE' | 'UPDATE' | 'CANCEL' | 'DEPART' | 'UNLOCK_STRIKE' | 'REVIEW_APPEAL'
  reason      TEXT,
  old_data    JSONB,
  new_data    JSONB,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. strike_appeals (đơn xin mở khóa)
CREATE TABLE strike_appeals (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id),
  reason      TEXT NOT NULL,
  status      appeal_status NOT NULL DEFAULT 'PENDING',
  admin_note  TEXT,
  reviewed_by UUID REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. system_configs (cấu hình hệ thống)
CREATE TABLE system_configs (
  key   VARCHAR(50) PRIMARY KEY,
  value VARCHAR(100) NOT NULL
);

INSERT INTO system_configs (key, value) VALUES
  ('pass_price',          '50000'),
  ('pass_duration_days',  '30'),
  ('cutoff_warn_mins',    '60'),
  ('cutoff_cancel_mins',  '30'),
  ('boarding_open_mins',  '15'),
  ('max_strikes',         '3'),
  ('lock_duration_days',  '7'),
  ('max_cancel_per_trip', '2'),
  ('overlap_window_mins', '60'),
  ('single_trip_price', '7000'),
  ('weekly_pass_price', '15000'),
  ('weekly_pass_duration_days', '7'),
  ('single_trip_window_hours', '48'),
  ('pending_payment_mins', '10'),
  ('backup_trigger_waitlist_count', '10');
```

---

## Phần B — Đặc Tả User Stories, API Contracts & Acceptance Criteria

---

### US-01: Đăng ký OTP (SV) & Đăng nhập Mật khẩu | `P0` | `STUDENT` / `COORDINATOR` / `ADMIN`

**Preconditions:** Chưa đăng nhập.

**Inputs — `POST /api/auth/register/request-otp` (Đăng ký SV):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `studentId` | `string` | Có | Regex `^[A-Z]{2}\d{6}$` | `400`: *"MSSV phải gồm 2 chữ + 6 số (vd: CE180001)"* |
| `email` | `string` | Có | Email hợp lệ, max 255 ký tự | `400`: *"Email không hợp lệ"* |
| `fullName` | `string` | Có | 2–100 ký tự | `400`: *"Họ tên phải từ 2 đến 100 ký tự"* |
| `password` | `string` | Có | Min 6 ký tự | `400`: *"Mật khẩu phải từ 6 ký tự trở lên"* |

**Processing (Request OTP):**
1. Nếu `studentId` đã tồn tại & `email_verified = true` → `409`: *"MSSV đã được đăng ký, vui lòng đăng nhập"*.
2. Nếu `email` đã thuộc tài khoản khác → `409`: *"Email này đã được gắn với tài khoản khác"*.
3. Nếu gửi OTP lần cuối < 60 giây → `429`: *"Vui lòng chờ 60 giây trước khi gửi lại"*.
4. Lưu user tạm (`email_verified = false`, `password_hash = BCrypt`), sinh OTP 6 số (hạn 5 phút, max 5 lần sai), gửi qua Gmail SMTP (log fallback khi `DEV_OTP_PREVIEW=true`) → trả `201`.

**Inputs — `POST /api/auth/register/verify-otp`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `studentId` | `string` | Có | Phải khớp lần `request-otp` | `400` |
| `otp` | `string` | Có | 6 chữ số | `400` |

**Processing (Verify OTP):** Kiểm tra OTP hash match, `expires_at > NOW()`, `attempts < 5` (sai 5 lần → `403`). Đúng → set `email_verified = true`, xóa OTP → trả `200` kèm `{ token, user, redirectUrl: "/trips" }`.

**Inputs — `POST /api/auth/login` (Đăng nhập chung):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `identifier` | `string` | Có | `MSSV` hoặc `Email` | `400` |
| `password` | `string` | Có | Không trống | `400` |

**Processing (Login):** Tìm theo `student_id` hoặc `email` → kiểm tra `email_verified = true`, `is_active = true`, `BCrypt.matches` → trả `200` kèm `{ token, user, redirectUrl }`.

**Acceptance Criteria:**
- `AC-1 (Happy - Register)`: Given SV nhập MSSV `SE180001`, email, họ tên, mật khẩu → When gửi OTP & nhập đúng OTP → Then tài khoản kích hoạt, nhận JWT token và chuyển tới `/trips`.
- `AC-2 (Happy - Login)`: Given tài khoản đã kích hoạt → When nhập `MSSV` hoặc `Email` + đúng mật khẩu → Then `200` trả JWT token & điều hướng đúng role.
- `AC-3 (Edge - Cooldown)`: Given SV vừa gửi OTP đăng ký → When bấm gửi lại trong 60 giây → Then `429 Too Many Requests`.
- `AC-4 (Edge - Brute-force)`: Given SV nhập sai OTP 5 lần → When nhập lần 5 → Then `403 Forbidden`, phải request OTP mới.

---

### US-02: Mua / Gia hạn Thẻ Tuần-Tháng, Vé lẻ & Ví nội bộ (PayOS) | `P0` | `STUDENT`

**Preconditions:** Đã đăng nhập `STUDENT`.

**Inputs — `POST /api/passes/checkout`:** `{ "plan": "MONTHLY" | "WEEKLY" }` (mặc định `MONTHLY`; giá `50.000đ / 30 ngày` hoặc `15.000đ / 7 ngày`).
**Inputs — `POST /api/reservations/{id}/pay`:** Thanh toán PayOS cho vé lẻ đang giữ chỗ `PENDING_PAYMENT` (`7.000đ`, hết hạn sau `10 phút`).
**Inputs — `GET /api/wallet/me`:** Trả `{ "balance": 0 }` (số dư Ví nội bộ F-BUS dùng trừ vé lẻ hoặc nhận hoàn tiền).

**Processing:**
1. Tìm giao dịch `PENDING` cũ → gọi PayOS Cancel + cập nhật DB `CANCELLED`.
2. Sinh `order_code` = `Date.now()` (hoặc snowflake) → gọi PayOS Create Payment Link → lưu `payment_transactions` (`PENDING`, `checkout_url`) → trả `{ qrCode, checkoutUrl, orderCode }`.
3. FE hiển thị QR modal + polling `GET /api/passes/status/{orderCode}` mỗi 3 giây.

**Webhook — `POST /api/passes/webhook` (PayOS callback):**
1. Xác thực `checksumKey` (verify signature PayOS).
2. Transaction idempotent: `UPDATE payment_transactions SET status = 'PAID', paid_at = NOW() WHERE order_code = $1 AND status = 'PENDING'`.
3. Nếu đã `PAID` (webhook gọi lặp) → bỏ qua.
4. Cộng `+30 ngày`:
   - Nếu chưa có thẻ hoặc `valid_until < NOW()` → `valid_from = NOW()`, `valid_until = NOW() + 30 days`.
   - Nếu thẻ còn hạn (`valid_until >= NOW()`) → `valid_from = old.valid_from`, `valid_until = old.valid_until + 30 days`.

**Polling — `GET /api/passes/status/{orderCode}`:**
1. Gọi PayOS `GET /v2/payment-requests/{orderCode}` kiểm tra trạng thái.
2. Nếu PayOS trả `PAID` mà DB còn `PENDING` → chạy logic tương tự webhook.
3. Trả `{ status, validUntil }`.

**Response — `GET /api/passes/me`:**
```json
{
  "hasPass": true,
  "validFrom": "2026-11-30T12:00:00Z",
  "validUntil": "2026-12-30T12:00:00Z",
  "daysLeft": 30,
  "pendingOrder": null
}
```

**Acceptance Criteria:**
- `AC-1 (Happy)`: Given SV chưa có thẻ → When mua thẻ, quét QR chuyển khoản → Then thẻ hiệu lực 30 ngày, trạng thái "Thẻ đang hoạt động".
- `AC-2 (Gia hạn)`: Given thẻ còn hạn 5 ngày → When mua thêm → Then `valid_until` cũ + 30 ngày (tổng 35 ngày).
- `AC-3 (Idempotent)`: Given webhook gọi 2 lần cùng `orderCode` → Then thẻ chỉ cộng 30 ngày 1 lần.
- `AC-4 (Hủy PENDING cũ)`: Given SV có 1 đơn `PENDING` cũ → When bấm mua lần 2 → Then đơn cũ chuyển `CANCELLED` trên cả DB và PayOS, trả QR mới.

---

### US-03: Tra cứu chuyến theo ngày & điểm đón | `P0` | `STUDENT`

**Preconditions:** Đã đăng nhập `STUDENT`, có Thẻ tháng còn hạn (thông tin hiển thị trên header).

**Inputs — `GET /api/trips?date=YYYY-MM-DD&origin_id=uuid`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `date` | `string` | Có | `YYYY-MM-DD`, >= hôm nay (`UTC+7`) | `400`: *"Ngày không hợp lệ"* |
| `origin_id` | `uuid` | Không | UUID của `locations` active | Trả tất cả điểm đón |

**Response (200):**
```json
{
  "trips": [
    {
      "id": "uuid",
      "origin": { "id": "uuid", "name": "KTX Khu A", "addressNote": "Cổng chính...", "mapsUrl": "..." },
      "destination": { "id": "uuid", "name": "FPTU Campus" },
      "departureTime": "2026-12-01T07:00:00+07:00",
      "capacity": 30,
      "confirmedCount": 29,
      "availableSeats": 1,
      "waitlistCount": 0,
      "status": "OPEN",
      "myReservation": null
    }
  ]
}
```

**Processing:** `availableSeats = capacity - COUNT(status IN ('CONFIRMED', 'BOARDED'))`. Trường `myReservation` chứa vé active của SV trên chuyến này (nếu có) để FE hiển thị "Đã đặt" thay "Đặt chỗ".

**Acceptance Criteria:**
- `AC-1`: Given 3 chuyến ngày 01/12 → When SV lọc ngày 01/12 → Then thấy 3 chuyến với số ghế trống chính xác.
- `AC-2`: Given SV đã đặt chuyến 07:00 → When tra cứu → Then chuyến 07:00 hiện `myReservation: { status: 'CONFIRMED', ticketCode: 'FBUS-8421' }`, nút đổi thành "Đã đặt".

---

### US-04: Đặt chỗ Atomic & Hàng chờ FIFO | `P0` | `STUDENT`

**Preconditions:** Đã đăng nhập `STUDENT`, thẻ tháng `valid_until >= trip.departure_time`, không bị khóa Strike, `trip.status = 'OPEN'` và `departure_time > NOW()`.

**Inputs — `POST /api/reservations`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `trip_id` | `uuid` | Có | Chuyến phải `OPEN`, `departure > NOW()` | `400`: *"Chuyến không khả dụng"* |

**Processing (trong Transaction `SERIALIZABLE` hoặc `SELECT ... FOR UPDATE`):**
1. `SELECT * FROM users WHERE id = $userId FOR UPDATE` → kiểm tra `locked_until IS NULL OR locked_until < NOW()`.
2. Kiểm tra thẻ tháng `valid_until >= trip.departure_time`.
3. `SELECT * FROM trips WHERE id = $tripId FOR UPDATE`.
4. `trip.status = 'OPEN'` và `trip.departure_time > NOW()`.
5. Kiểm tra Partial Unique Index → không có vé active trên chuyến này.
6. `SELECT COUNT(*) FROM reservations WHERE trip_id = $tripId AND user_id = $userId AND status = 'CANCELLED'` → `< max_cancel_per_trip (2)`.
7. Kiểm tra chuyến trùng giờ (< 60 phút cùng ngày `UTC+7`) với vé active khác.
8. Sinh `ticket_code` = `'FBUS-' + 4 ký tự alphanumeric in hoa` (vd `FBUS-A8K2`, retry nếu trùng unique).
9. `confirmed_count = COUNT(*) FROM reservations WHERE trip_id = $tripId AND status IN ('CONFIRMED', 'BOARDED')`:
   - Nếu `< capacity` → INSERT `CONFIRMED`, `entry_type = 'BOOKED'`.
   - Nếu `>= capacity` → `UPDATE trips SET waitlist_seq_counter = waitlist_seq_counter + 1`, INSERT `WAITLISTED` với `waitlist_seq = new_counter`, `entry_type = 'BOOKED'`.
10. Commit → trả `201`.

**Response (201):**
```json
{
  "reservation": {
    "id": "uuid",
    "ticketCode": "FBUS-8421",
    "status": "CONFIRMED",
    "waitlistPosition": null,
    "tripInfo": { "departureTime": "...", "origin": "KTX Khu A", "destination": "FPTU Campus" },
    "qrData": "FBUS-8421"
  }
}
```
Hoặc nếu `WAITLISTED`: `status: "WAITLISTED"`, `waitlistPosition: 1`.

**Acceptance Criteria:**
- `AC-1 (Happy)`: Given chuyến 30 ghế, 20 đã đặt → When SV đặt → Then `CONFIRMED`, nhận mã `FBUS-XXXX` + QR.
- `AC-2 (Hết ghế)`: Given chuyến 30/30 → When SV đặt → Then `WAITLISTED #1` kèm mã vé + QR.
- `AC-3 (Concurrency – Ghế cuối)`: Given 1 ghế trống, 2 request đồng thời → Then 1 `CONFIRMED` + 1 `WAITLISTED #1` (automated test bắt buộc).
- `AC-4 (Trùng chuyến)`: Given SV đã có vé active trên chuyến → When đặt lại → Then `409`: *"Bạn đã có vé trên chuyến này"*.
- `AC-5 (Trùng giờ)`: Given SV có vé chuyến 07:00 → When đặt chuyến 07:30 cùng ngày → Then `409`: *"Bạn đã có vé chuyến 07:00, lệch dưới 60 phút"*.
- `AC-6 (Hết lượt hủy)`: Given SV đã hủy 2 lần trên chuyến → When đặt lại lần 3 → Then `403`: *"Bạn đã hết lượt đặt lại chuyến này"*.
- `AC-7 (Bị khóa Strike)`: Given `locked_until > NOW()` → When đặt → Then `403`: *"Tài khoản bị khóa đặt chỗ đến DD/MM/YYYY"*.
- `AC-8 (Thẻ hết hạn trước ngày chạy)`: Given thẻ hạn 01/12, chuyến 02/12 → When đặt → Then `403`: *"Thẻ tháng hết hạn trước ngày khởi hành"*.

---

### US-05: Hủy vé & Tự động đôn hàng chờ | `P0` | `STUDENT`

**Preconditions:** SV có vé `CONFIRMED` hoặc `WAITLISTED`, `trip.status = 'OPEN'`.

**Inputs — `POST /api/reservations/{id}/cancel`:** Không cần body.

**Processing (Transaction):**
1. `SELECT * FROM reservations WHERE id = $id AND user_id = $userId FOR UPDATE` → kiểm tra `status IN ('CONFIRMED', 'WAITLISTED')`.
2. `SELECT * FROM trips WHERE id = reservation.trip_id FOR UPDATE` → kiểm tra `status = 'OPEN'`.
3. Nếu vé `CONFIRMED` và `NOW() > trip.departure_time - cutoff_cancel_mins`:
   - `strike_count + 1` cho SV; nếu `>= max_strikes` → `locked_until = NOW() + lock_duration_days`, `strike_count = 0`.
4. `UPDATE reservations SET status = 'CANCELLED', cancelled_at = NOW()`.
5. Nếu vé vừa hủy là `CONFIRMED` **và** chưa vào khung Boarding (`NOW() < departure_time - boarding_open_mins` và `boarding_opened_at IS NULL`):
   - `SELECT * FROM reservations WHERE trip_id = $tripId AND status = 'WAITLISTED' ORDER BY waitlist_seq ASC LIMIT 1 FOR UPDATE`.
   - Nếu có → `UPDATE SET status = 'CONFIRMED'` (giữ nguyên `ticket_code`), INSERT notification `PROMOTED`, gửi email.
6. Commit → `200`.

**Acceptance Criteria:**
- `AC-1 (Happy)`: Given vé `CONFIRMED`, trước `T - 30p` → When hủy → Then `CANCELLED`, không Strike; `#1` hàng chờ được đôn lên `CONFIRMED` (giữ mã vé cũ).
- `AC-2 (Hủy muộn)`: Given vé `CONFIRMED`, sau `T - 30p` → When hủy → Then `CANCELLED` + 1 Strike.
- `AC-3 (3 Strike khóa)`: Given `strike_count = 2` → When hủy muộn (+1) → Then `locked_until` = 7 ngày, `strike_count` reset về 0.
- `AC-4 (Double-cancel)`: Given 2 request hủy cùng vé → Then 1 `CANCELLED` + 1 `409 Conflict`.
- `AC-5 (Hủy waitlist)`: Given vé `WAITLISTED #3` → When hủy → Then `CANCELLED`; `#4` trở lên tính hạng `#3`, `#4`... (tính động, không cập nhật DB).
- `AC-6 (Hủy CONFIRMED trong giờ Boarding)`: Given `boarding_opened_at IS NOT NULL` → When SV hủy vé `CONFIRMED` → Then `CANCELLED` (có Strike nếu sau T-30p), nhưng **không đôn online** (nhường ĐPV vớt tại bến).

---

### US-06: Xem Vé của tôi & QR Code | `P0` | `STUDENT`

**Preconditions:** Đã đăng nhập `STUDENT`.

**Inputs — `GET /api/reservations/my?tab=active|history`:**

**Response (200):**
```json
{
  "reservations": [
    {
      "id": "uuid",
      "ticketCode": "FBUS-8421",
      "status": "CONFIRMED",
      "waitlistPosition": null,
      "tripInfo": {
        "id": "uuid",
        "departureTime": "2026-12-01T07:00:00+07:00",
        "origin": "KTX Khu A",
        "destination": "FPTU Campus"
      },
      "qrData": "FBUS-8421",
      "canCancel": true,
      "cancelDeadline": "2026-12-01T06:30:00+07:00",
      "entryType": "BOOKED"
    }
  ]
}
```

**Processing:**
- `tab=active` → `status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED')`.
- `tab=history` → `status IN ('CANCELLED', 'NO_SHOW', 'EXPIRED')`.
- `waitlistPosition` = `ROW_NUMBER() OVER (PARTITION BY trip_id ORDER BY waitlist_seq ASC)` trong các vé `WAITLISTED` cùng chuyến.
- `canCancel` = `true` khi `status IN ('CONFIRMED', 'WAITLISTED')` và `trip.status = 'OPEN'`.
- FE ẩn nút Hủy khi `canCancel = false` hoặc `status = 'BOARDED'`.

**Acceptance Criteria:**
- `AC-1`: Given SV có 1 vé `CONFIRMED` + 1 `WAITLISTED #2` → When mở `/my-tickets` tab Active → Then hiển thị 2 vé, mỗi vé có QR Code + mã vé, vé chờ hiện `#2`.
- `AC-2`: Given vé `BOARDED` → When mở → Then `canCancel: false`, không có nút Hủy.

---

### US-07: Tạo / Sửa / Hủy chuyến | `P0` | `COORDINATOR`

**Preconditions:** Đã đăng nhập `COORDINATOR`.

**Inputs — `POST /api/trips` (Tạo):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `origin_id` | `uuid` | Có | Phải active, `kind = PICKUP_POINT` | `400` |
| `destination_id` | `uuid` | Có | Phải active, `origin_id <> destination_id` | `400` |
| `departure_time` | `ISO 8601` | Có | `> NOW()` | `400`: *"Giờ khởi hành phải ở tương lai"* |
| `capacity` | `int` | Có | 1–100 | `400` |

**Inputs — `PATCH /api/trips/{id}` (Sửa):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `departure_time` | `ISO 8601` | Không | `> NOW()` | `400` |
| `capacity` | `int` | Không | `>= occupied_count` | `400`: *"Đã có N vé xác nhận/lên xe, không thể giảm dưới N"* |
| `reason` | `string` | Có | 5–500 ký tự | `400`: *"Vui lòng nhập lý do chỉnh sửa"* |

**Processing (Sửa):**
1. `occupied_count = COUNT(status IN ('CONFIRMED', 'BOARDED'))`.
2. Nếu `new_capacity < occupied_count` → `400`.
3. Nếu có vé `BOARDED` (`boarded_count > 0`) → chặn sửa `origin_id`, `destination_id`, `capacity`.
4. Nếu tăng sức chứa `delta = new_capacity - old_capacity > 0` và chưa vào Boarding:
   - Đôn `MIN(delta, waitlisted_count)` người đầu hàng chờ lên `CONFIRMED` (giữ `ticket_code`).
5. Ghi `audit_logs` (old data / new data / reason).
6. Gửi notification `SCHEDULE_CHANGE` cho toàn bộ vé active; nếu phát hiện SV có chuyến khác cùng ngày lệch `< 60 phút` → kèm cảnh báo trùng lịch trong email.

**Inputs — `POST /api/trips/{id}/cancel` (Hủy chuyến):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `reason` | `string` | Có | 5–500 ký tự | `400` |

**Processing:** Chỉ khi `status = 'OPEN'`. Chuyển tất cả vé `CONFIRMED` / `WAITLISTED` → `CANCELLED` (không tính Strike). Ghi audit log + gửi notification `TRIP_CANCELLED` đồng loạt.

**Acceptance Criteria:**
- `AC-1 (Tạo)`: Given ĐPV chọn điểm đón, điểm đến, giờ chạy, 30 ghế → When lưu → Then chuyến `OPEN`, ghi audit log.
- `AC-2 (Giảm capacity)`: Given 25 vé `CONFIRMED` → When sửa capacity = 20 → Then `400`: *"Đã có 25 vé..."*.
- `AC-3 (Tăng capacity)`: Given 30/30 + 3 waitlist → When sửa capacity = 33 → Then 3 người đầu waitlist được đôn `CONFIRMED`.
- `AC-4 (Hủy chuyến)`: Given chuyến 20 vé → When ĐPV hủy + nhập lý do → Then 20 vé → `CANCELLED` (0 Strike), tất cả SV nhận thông báo.

---

### US-08: Điểm danh QR, No-show, Vớt chờ & Walk-in, Xuất bến | `P0` | `COORDINATOR`

**Preconditions:** Đã đăng nhập `COORDINATOR`, chuyến `status = 'OPEN'`.

**8A. `POST /api/coordinator/trips/{id}/boarding/open-demo` (Mở boarding sớm cho demo):**
- Set `boarding_opened_at = NOW()` → `200`.

**8B. `POST /api/coordinator/trips/{id}/boarding/scan` (Quét QR / Nhập mã vé / MSSV):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `identifier` | `string` | Có | `FBUS-XXXX` hoặc `SExxxxxx` hoặc MSSV | `400` |

**Processing:**
1. Tìm reservation theo `ticket_code` hoặc `user.student_id` + `trip_id`.
2. Kiểm tra `reservation.trip_id === tripId` → sai → `400`: *"Vé thuộc chuyến khác (HH:mm)"*.
3. Nếu `status = 'CONFIRMED'`:
   - `UPDATE SET status = 'BOARDED', boarded_at = NOW()` → `200` kèm `{ action: 'BOARDED', name, studentId }`.
4. Nếu `status = 'WAITLISTED'`:
   - Kiểm tra đang trong giờ Boarding (`boarding_opened_at IS NOT NULL` hoặc `NOW() >= departure_time - boarding_open_mins`).
   - Kiểm tra `occupied_count < capacity` (còn ghế trống thực tế).
   - Nếu OK → `UPDATE SET status = 'BOARDED', boarded_at = NOW()` → `200` kèm `{ action: 'WAITLIST_BOARDED' }`.
   - Nếu chưa giờ Boarding → `400`: *"Chưa tới giờ vớt chỗ"*.
   - Nếu hết ghế → `400`: *"Xe đã đủ chỗ"*.
5. Nếu `status IN ('CANCELLED', 'NO_SHOW', 'EXPIRED')` → `409`: *"Vé không còn hiệu lực"*.
6. Nếu `status = 'BOARDED'` → `409`: *"Sinh viên đã lên xe"*.

**8C. `POST /api/coordinator/trips/{id}/boarding/no-show`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `reservation_id` | `uuid` | Có | `status = 'CONFIRMED'` | `400` |

**Processing:**
1. Kiểm tra đang trong giờ Boarding.
2. `UPDATE SET status = 'NO_SHOW', no_show_at = NOW()`.
3. `strike_count + 1` cho SV (nếu `>= max_strikes` → khóa 7 ngày).

**8D. `POST /api/coordinator/trips/{id}/boarding/undo-no-show`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `reservation_id` | `uuid` | Có | `status = 'NO_SHOW'` | `400` |

**Processing:**
1. Kiểm tra `occupied_count < capacity` (ghế chưa bị lấp).
2. `UPDATE SET status = 'BOARDED', boarded_at = NOW(), no_show_at = NULL`.
3. `strike_count - 1` cho SV; nếu `locked_until` vừa set do strike này → `locked_until = NULL`.

**8E. `POST /api/coordinator/trips/{id}/boarding/walk-in`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `student_id` | `string` | Có | `^[A-Z]{2}\d{6}$`, user tồn tại | `400` |

**Processing:** *(Lưu ý: KHÔNG chặn `locked_until`, vì khóa Strike chỉ cấm đặt online, SV có thẻ tháng vẫn được đi walk-in nếu còn ghế).*
1. Kiểm tra SV có Thẻ tháng `valid_until >= departure_time`.
2. Kiểm tra không có vé active trên chuyến này & không trùng giờ chuyến khác.
3. `occupied_count < capacity`.
4. INSERT `BOARDED`, `entry_type = 'WALK_IN'`, `boarded_at = NOW()`, sinh `ticket_code`.

**8F. `POST /api/coordinator/trips/{id}/depart` (Chốt xuất bến):**
**Processing:**
1. Chỉ khi `trip.status = 'OPEN'`.
2. `UPDATE trips SET status = 'DEPARTED'`.
3. `UPDATE reservations SET status = 'NO_SHOW', no_show_at = NOW()` cho vé `CONFIRMED` còn sót → `+1 Strike` cho mỗi SV.
4. `UPDATE reservations SET status = 'EXPIRED'` cho vé `WAITLISTED` còn lại → không tính Strike.

**8G. `GET /api/coordinator/trips/{id}/roster` (Danh sách điểm danh):**
**Response (200):**
```json
{
  "trip": { "id": "uuid", "departureTime": "...", "origin": "...", "destination": "...", "capacity": 30, "status": "OPEN", "boardingOpenedAt": null },
  "stats": { "confirmedCount": 29, "boardedCount": 26, "noShowCount": 1, "waitlistCount": 3, "availableSeats": 1 },
  "confirmed": [
    { "id": "uuid", "studentId": "SE180001", "fullName": "An", "ticketCode": "FBUS-8421", "status": "BOARDED", "boardedAt": "..." },
    { "id": "uuid", "studentId": "SE180002", "fullName": "Bảo", "ticketCode": "FBUS-7532", "status": "CONFIRMED", "boardedAt": null }
  ],
  "waitlist": [
    { "id": "uuid", "studentId": "SE180099", "fullName": "Bình", "ticketCode": "FBUS-9104", "status": "WAITLISTED", "position": 1 }
  ]
}
```

**Acceptance Criteria:**
- `AC-1 (Quét CONFIRMED)`: Given vé `CONFIRMED` → When quét QR → Then `BOARDED`, thanh đối chiếu tăng.
- `AC-2 (Quét WAITLISTED - còn ghế)`: Given vé `WAITLISTED`, giờ Boarding, 1 ghế trống → When quét QR → Then `BOARDED` ngay, không hủy vé chờ người khác.
- `AC-3 (Quét WAITLISTED - hết ghế)`: Given 0 ghế trống → When quét QR vé chờ → Then `400`: *"Xe đã đủ chỗ"*.
- `AC-4 (Quét sai chuyến)`: Given vé chuyến 08:00 → When quét tại xe 07:00 → Then `400`: *"Vé thuộc chuyến 08:00"*.
- `AC-5 (No-show & Hoàn tác)`: Given vé `CONFIRMED` chưa lên → When tick No-show → Then `NO_SHOW` + 1 Strike; When SV chạy kịp + còn ghế → hoàn tác → `BOARDED`, gỡ Strike.
- `AC-6 (Walk-in)`: Given SV `SE180200` không có vé, có thẻ tháng, 2 ghế trống → When ĐPV nhập MSSV → Then `BOARDED` (`WALK_IN`).
- `AC-7 (Xuất bến)`: Given 2 vé `CONFIRMED` chưa lên + 3 vé `WAITLISTED` → When ĐPV bấm "Xe đã xuất bến" → Then 2 vé → `NO_SHOW` (+1 Strike mỗi SV), 3 vé → `EXPIRED`, chuyến → `DEPARTED`.

---

### US-09: Thông báo In-app + Email & Trigger demo | `P0` | `STUDENT` / `COORDINATOR`

**Preconditions:** Chuyến `OPEN`, có vé active.

**Inputs — `GET /api/notifications?page=1&limit=20`:** Phân trang, sắp `created_at DESC`.

**Inputs — `POST /api/demo/trigger-reminders` (Chỉ cho `COORDINATOR`):**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `trip_id` | `uuid` | Có | Chuyến `OPEN` | `400` |
| `type` | `string` | Có | `WAITLIST_WARN_60` hoặc `REMINDER_30` | `400` |

**Processing:** Giả lập job trigger → gửi notification cho toàn bộ vé `WAITLISTED` (T-60p) hoặc `CONFIRMED` (T-30p) của chuyến. Ghi notification DB + gửi email SMTP (nếu SMTP fail → `email_sent = false`, log lỗi, không block).

**Job chạy thật (cron 1 phút):** Quét chuyến `OPEN` có `departure_time - 60 mins <= NOW()` chưa gửi `WAITLIST_WARN_60` → gửi. Tương tự cho `REMINDER_30` tại `T - 30p`.

**Acceptance Criteria:**
- `AC-1 (Đôn chỗ)`: Given SV `#1` hàng chờ → When SV trước hủy → Then SV `#1` nhận notification `PROMOTED` + email.
- `AC-2 (Demo trigger)`: Given chuyến 09:00 → When ĐPV bấm trigger T-60p lúc 20:00 (giả lập) → Then toàn bộ `WAITLISTED` nhận notification ngay.
- `AC-3 (SMTP fail)`: Given SMTP timeout → When trigger → Then notification lưu DB `email_sent = false`, API không lỗi 500.

---

### US-10: Quản trị hệ thống (`/admin`) | `P1` | `ADMIN`

**Preconditions:** Đã đăng nhập `ADMIN`.

**10A. CRUD Địa điểm — `GET/POST/PATCH /api/admin/locations`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `name` | `string` | Có | 2–100, unique | `400` / `409` |
| `kind` | `string` | Có | `PICKUP_POINT` hoặc `CAMPUS` | `400` |
| `address_note` | `string` | Không | Max 500 | `400` |
| `maps_url` | `string` | Không | URL hợp lệ | `400` |
| `is_active` | `boolean` | Không | — | — |

**10B. CRUD Điều phối viên — `GET/POST /api/admin/coordinators` & `PATCH /api/admin/coordinators/{id}/status`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `email` | `string` | Có | Email unique | `400` / `409` |
| `fullName` | `string` | Có | 2–100 | `400` |
| `password` | `string` | Có | Min 6 ký tự | `400` |

**10C. Đối soát giao dịch — `GET /api/admin/transactions?page=1&status=PAID`:** Danh sách phân trang.

**10D. Duyệt đơn mở khóa Strike — `POST /api/admin/appeals/{id}/review`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `action` | `string` | Có | `APPROVE` hoặc `REJECT` | `400` |
| `admin_note` | `string` | Không (Có nếu REJECT) | Max 500 | `400` |

**Processing:**
- `APPROVE`: `strike_appeals.status = 'APPROVED'`, `user.locked_until = NULL`, `user.strike_count = 0` → ghi audit log + notification cho SV.
- `REJECT`: `strike_appeals.status = 'REJECTED'`, `admin_note` → notification cho SV.

**10E. Gửi đơn xin mở khóa (SV) — `POST /api/appeals`:**
| Field | Type | Required | Validation | On Invalid |
|---|---|---|---|---|
| `reason` | `string` | Có | 10–500 ký tự | `400` |

**Processing:** Chỉ khi `locked_until > NOW()` và chưa có đơn `PENDING` cho đợt khóa hiện tại.

**10F. Audit Log — `GET /api/admin/audit-logs?entity_type=trip&page=1`:** Phân trang.

**10G. Cấu hình — `GET/PATCH /api/admin/configs`:** Trả & cập nhật các key trong `system_configs`.

**Acceptance Criteria:**
- `AC-1 (Thêm điểm đón)`: Given Admin tạo "Vinhomes Grand Park" → When lưu → Then ĐPV thấy trong dropdown tạo chuyến.
- `AC-2 (Duyệt appeal)`: Given SV bị khóa gửi đơn → When Admin duyệt → Then `locked_until = NULL`, `strike_count = 0`, SV nhận thông báo "Đã được mở khóa".
- `AC-3 (Từ chối appeal)`: Given đơn → When Admin từ chối + lý do → Then SV nhận thông báo lý do, vẫn bị khóa.
- `AC-4 (Đơn trùng)`: Given SV đã có 1 đơn `PENDING` → When gửi đơn 2 → Then `409`: *"Bạn đã có đơn đang chờ duyệt"*.

---

## Phần C — Ma trận kiểm tra Scope vs. User Stories

| In-Scope Brief | User Story | Priority |
|---|---|---|
| 1. Xác thực & Thẻ tháng PayOS | US-01, US-02 | P0 |
| 2. Mô hình Chuyến & Tra cứu | US-03 | P0 |
| 3. Đặt chỗ Atomic, Chống trùng & FIFO | US-04 | P0 |
| 4. Hủy vé, Cut-off & Strike | US-05 | P0 |
| 5. Quản lý, Sửa & Hủy chuyến (ĐPV) | US-07 | P0 |
| 6. Vé QR, Điểm danh, Vớt chờ, Walk-in & Xuất bến | US-06, US-08 | P0 |
| 7. Trang `/admin`, Thông báo & Test nghiệm thu | US-09, US-10 | P0/P1 |

> ✅ Mọi mục In-Scope trong `01-brief.md` đều được cover bởi ít nhất 1 User Story.
