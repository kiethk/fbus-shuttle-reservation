# T-16 — QA Checklist & Database Integrity

Checklist dựa trên acceptance criteria trong [03-spec.md](../ba/03-spec.md). Đánh dấu PASS chỉ sau khi chạy trên database đã migrate và API/FE đang hoạt động; các mục liên quan đến tính năng chưa triển khai vẫn để trống.

## Chuẩn bị dữ liệu

1. Tạo database rỗng, chạy backend để Flyway áp dụng toàn bộ migration.
2. Tài khoản seed dùng mật khẩu `Demo@123`:
   - Admin: `admin@fpt.edu.vn` / `Admin@123`.
   - Điều phối viên: `demo.coordinator01@fpt.edu.vn`.
   - Sinh viên `DM000001`: thẻ còn hạn.
   - Sinh viên `DM000011`: thẻ hết hạn.
   - Sinh viên `DM000029`: 2 Strike.
   - Sinh viên `DM000030`: đang bị khóa.
3. Migration tạo 4 địa điểm, 8 chuyến demo; chuyến KTX Khu A lúc 07:00 có sức chứa 30 và 29 vé xác nhận.

## Acceptance criteria — 10 User Stories

### US-01 — Đăng ký, đăng nhập
- [ ] AC-1: Đăng ký bằng MSSV/email, xác thực OTP thành công và nhận JWT.
- [ ] AC-2: Đăng nhập bằng MSSV hoặc email với mật khẩu đúng; chuyển hướng theo role.
- [ ] AC-3: Gửi lại OTP trong 60 giây bị từ chối với HTTP 429.
- [ ] AC-4: Nhập OTP sai 5 lần bị từ chối với HTTP 403 và phải xin OTP mới.

### US-02 — Thẻ tháng PayOS
- [ ] AC-1: Thanh toán thành công tạo thẻ hiệu lực 30 ngày.
- [ ] AC-2: Gia hạn khi thẻ còn 5 ngày cộng thêm 30 ngày vào hạn cũ.
- [ ] AC-3: Gửi lại cùng webhook không cộng hạn thẻ lần hai.
- [ ] AC-4: Mua lần nữa hủy giao dịch PENDING cũ và tạo QR mới.

### US-03 — Tra cứu chuyến
- [ ] AC-1: Lọc ngày hiển thị đúng chuyến và số ghế trống; ngày được tính theo UTC+7.
- [ ] AC-2: Chuyến đã đặt hiển thị đúng `myReservation`, mã vé và trạng thái.

### US-04 — Đặt chỗ và hàng chờ
- [ ] AC-1: Còn ghế thì đặt thành công, có mã vé và QR.
- [ ] AC-2: Hết ghế thì vào WAITLISTED đúng thứ tự FIFO.
- [ ] AC-3: Hai request đồng thời tranh ghế cuối chỉ có một CONFIRMED.
- [ ] AC-4: Đặt trùng chuyến bị từ chối HTTP 409.
- [ ] AC-5: Đặt hai chuyến cách nhau dưới 60 phút bị từ chối HTTP 409.
- [ ] AC-6: Hủy hai lần rồi đặt lại bị từ chối HTTP 403.
- [ ] AC-7: Tài khoản đang bị khóa không đặt được.
- [ ] AC-8: Thẻ hết hạn trước giờ khởi hành không đặt được.

### US-05 — Hủy vé và Strike
- [ ] AC-1: Hủy trước T-30 phút không Strike và đôn người chờ đầu tiên.
- [ ] AC-2: Hủy sau T-30 phút tăng Strike.
- [ ] AC-3: Strike thứ ba khóa 7 ngày và reset bộ đếm theo cấu hình.
- [ ] AC-4: Hai request hủy đồng thời chỉ có một thành công, request còn lại HTTP 409.
- [ ] AC-5: Hủy vé WAITLISTED cập nhật thứ hạng hiển thị mà không sửa các số thứ tự đã cấp.
- [ ] AC-6: Trong cửa sổ Boarding, hủy vé không tự động đôn người chờ.

### US-06 — Vé của tôi
- [ ] AC-1: Tab Active hiển thị vé CONFIRMED/WAITLISTED, QR, mã vé và vị trí hàng chờ.
- [ ] AC-2: Vé BOARDED không thể hủy.

### US-07 — Quản lý chuyến ĐPV
- [ ] AC-1: Tạo chuyến thành công với trạng thái OPEN và audit log.
- [ ] AC-2: Giảm sức chứa thấp hơn số vé đã xác nhận bị từ chối HTTP 400.
- [ ] AC-3: Tăng sức chứa đôn hàng chờ theo FIFO.
- [ ] AC-4: Hủy chuyến cập nhật vé không Strike và thông báo cho hành khách.

### US-08 — Boarding
- [ ] AC-1: Quét vé CONFIRMED chuyển sang BOARDED.
- [ ] AC-2: Vé WAITLISTED được nhận khi Boarding còn ghế.
- [ ] AC-3: Vé WAITLISTED bị từ chối khi xe đã đủ chỗ.
- [ ] AC-4: Quét vé thuộc chuyến khác bị từ chối HTTP 400.
- [ ] AC-5: No-show tạo Strike; hoàn tác hợp lệ chuyển BOARDED và gỡ Strike.
- [ ] AC-6: Walk-in đủ điều kiện được ghi nhận với entry type WALK_IN.
- [ ] AC-7: Xuất bến chốt NO_SHOW/EXPIRED và trạng thái chuyến DEPARTED.

### US-09 — Thông báo
- [ ] AC-1: Người được đôn nhận notification PROMOTED.
- [ ] AC-2: Demo trigger tạo notification cho đúng nhóm vé của chuyến.
- [ ] AC-3: SMTP lỗi vẫn lưu notification, `email_sent = false`, API không trả 500.

### US-10 — Quản trị
- [ ] AC-1: Admin thêm địa điểm; địa điểm xuất hiện trong dropdown tạo chuyến.
- [ ] AC-2: Duyệt appeal xóa khóa/Strike và gửi notification.
- [ ] AC-3: Từ chối appeal cần lý do; tài khoản vẫn bị khóa và nhận notification.
- [ ] AC-4: Sinh viên có appeal PENDING không tạo được đơn trùng (HTTP 409).

## Kiểm tra API của T-12–T-14

- [ ] Sau migration: có 1 Admin, 2 Điều phối viên, 30 Sinh viên, 4 địa điểm và 8 chuyến.
- [ ] `GET /api/locations` chỉ trả điểm đón PICKUP_POINT đang hoạt động để FE chọn trạm.
- [ ] Tìm chuyến theo ngày hôm nay/tương lai; biên ngày được tính ở `Asia/Ho_Chi_Minh`; ngày sai hoặc quá khứ trả HTTP 400.
- [ ] `origin_id` active lọc đúng điểm đón; UUID không hợp lệ hoặc inactive trả các chuyến của mọi điểm đón.
- [ ] Số ghế trống tính CONFIRMED + BOARDED; hàng chờ và vé của người dùng hiện tại không bị trộn lẫn.
- [ ] Notifications chỉ trả dữ liệu của người đăng nhập, mới nhất trước, page bắt đầu từ 1.
- [ ] Admin tạo/sửa/đọc địa điểm; tên trùng không phân biệt hoa thường trả HTTP 409; URL sai trả HTTP 400.
- [ ] Admin đọc/cập nhật cấu hình với số nguyên dương; key không tồn tại hoặc giá trị sai trả HTTP 400.
- [ ] Request chưa đăng nhập trả HTTP 401; role không phải ADMIN gọi `/api/admin/**` trả HTTP 403.

`PATCH /api/admin/configs` nhận object key/value, ví dụ `{"pass_price":"75000"}`; response chứa object `configs`.

## Database integrity

Các truy vấn lỗi dưới đây phải trả về **0 dòng**:

```sql
-- Một người không có nhiều vé active trên cùng chuyến.
SELECT trip_id, user_id, COUNT(*)
FROM reservations
WHERE status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED')
GROUP BY trip_id, user_id
HAVING COUNT(*) > 1;

-- Số ghế đã xác nhận/đã lên xe không vượt sức chứa.
SELECT t.id, t.capacity, COUNT(r.id) AS occupied
FROM trips t
JOIN reservations r ON r.trip_id = t.id
WHERE r.status IN ('CONFIRMED', 'BOARDED')
GROUP BY t.id, t.capacity
HAVING COUNT(r.id) > t.capacity;

-- Mỗi số thứ tự hàng chờ chỉ được cấp một lần trên một chuyến.
SELECT trip_id
FROM reservations
WHERE waitlist_seq IS NOT NULL
GROUP BY trip_id
HAVING COUNT(waitlist_seq) <> COUNT(DISTINCT waitlist_seq);

-- Bộ đếm hàng chờ không được nhỏ hơn số thứ tự đã cấp.
SELECT t.id, t.waitlist_seq_counter, MAX(r.waitlist_seq) AS max_issued_seq
FROM trips t
LEFT JOIN reservations r ON r.trip_id = t.id
GROUP BY t.id, t.waitlist_seq_counter
HAVING t.waitlist_seq_counter < COALESCE(MAX(r.waitlist_seq), 0);

-- Không có vé active của cùng sinh viên cho các chuyến cùng ngày cách nhau dưới 60 phút.
SELECT r1.user_id, r1.id AS reservation_1, r2.id AS reservation_2
FROM reservations r1
JOIN trips t1 ON t1.id = r1.trip_id
JOIN reservations r2 ON r2.user_id = r1.user_id AND r2.id > r1.id
JOIN trips t2 ON t2.id = r2.trip_id
WHERE r1.status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED')
  AND r2.status IN ('CONFIRMED', 'WAITLISTED', 'BOARDED')
  AND (t1.departure_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE
      = (t2.departure_time AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE
  AND ABS(EXTRACT(EPOCH FROM (t1.departure_time - t2.departure_time))) < 3600;
```

Vị trí hiển thị của hàng chờ là thứ hạng động theo `waitlist_seq` (dùng `ROW_NUMBER()`); không yêu cầu cập nhật lại các số đã cấp khi hủy hoặc được đôn.
