# F-BUS Telemetry Simulator API — Handoff cho Thành (`NguyenThanh111`)

Thành **không cần kết nối trực tiếp vào Postgres/Supabase DB**. Simulator chỉ cần gọi 2 REST endpoint dưới đây kèm header `X-Telemetry-Key`.

## 1. Thông tin kết nối
- **Production Base URL:** `https://fbus-shuttle-reservation.onrender.com`
- **Local Dev Base URL:** `http://localhost:8080`
- **Header bắt buộc:** `X-Telemetry-Key: <TELEMETRY_API_KEY>`
  - Mặc định local/dev nếu chưa đổi env trên Render: `fbus-telemetry-dev-key`
  - *(Kiểm tra biến môi trường `TELEMETRY_API_KEY` trên Render trước khi chạy bản live.)*

---

## 2. Dữ liệu mạng lưới đã seed sẵn trên DB
- **18 xe F-BUS (`01`–`18`):** 45 chỗ (`01–03, 11–13`), 29 chỗ (`04–07, 14–16`), 16 chỗ (`08–10, 17–18`).
- **10 cặp tuyến F-BUS (20 tuyến `IN`/`OUT`)** phủ TP.HCM & Bình Dương:
  - `FB-01` (Làng ĐH), `FB-01E` (Express KTX A), `FB-02` (Vinhomes Grand Park), `FB-03` (Thủ Đức – Lê Văn Việt), `FB-04` (Feeder Ga Metro Khu CNC), `FB-05` (Quận 1 – Hàng Xanh – Gigamall), `FB-06` (Quận 7 – SC VivoCity – Cầu Phú Mỹ), `FB-07` (Gò Vấp – Emart – BX Miền Đông cũ), `FB-08` (Bình Dương – Chợ Dĩ An – GO! Dĩ An), `FB-09` (Quận 2 – Thảo Điền – Estella – Ga An Phú).
- **Lịch chạy 7 ngày liên tiếp** (tự động xuất hiện trong `/api/telemetry/active-trips` trong cửa sổ `now - 2h .. now + 48h`).

---

## 3. Endpoint 1 — Lấy danh sách chuyến & tọa độ các trạm
Gọi khi simulator khởi động (hoặc định kỳ mỗi 5–10 phút để cập nhật chuyến mới).

```bash
curl -s "https://fbus-shuttle-reservation.onrender.com/api/telemetry/active-trips" \
  -H "X-Telemetry-Key: fbus-telemetry-dev-key"
```

**Response mẫu (`200 OK`):**
```json
{
  "generatedAt": "2026-12-03T00:00:00Z",
  "trips": [
    {
      "tripId": "30000000-0000-0000-0000-000000000007",
      "routeCode": "FB-01-IN",
      "routeName": "Làng ĐH (KTX B - KTX A - Suối Tiên) -> FPTU",
      "vehicleCode": "01",
      "avgSpeedKmh": 36.0,
      "fuelCostPerKm": 4200,
      "fuelLevelPct": 92.0,
      "departureTime": "2026-12-03T23:45:00Z",
      "stops": [
        { "stopOrder": 1, "locationId": "...", "name": "KTX Khu B", "lat": 10.8824, "lng": 106.7825, "distanceFromStartKm": 0.0, "estimatedOffsetMins": 0 },
        { "stopOrder": 2, "locationId": "...", "name": "KTX Khu A", "lat": 10.8781, "lng": 106.8062, "distanceFromStartKm": 3.1, "estimatedOffsetMins": 8 }
      ]
    }
  ]
}
```

---

## 4. Endpoint 2 — Bắn tọa độ GPS, vận tốc & nhiên liệu (mỗi 2–3 giây)
Mỗi lần simulator ping thành công, xe sẽ lập tức xuất hiện & di chuyển mượt trên bản đồ live ở `/trips`, `/coordinator`, và `/admin` (Frontend tự poll `GET /api/trips/live` mỗi 2 giây).

```bash
curl -s -X POST "https://fbus-shuttle-reservation.onrender.com/api/telemetry/ping" \
  -H "Content-Type: application/json" \
  -H "X-Telemetry-Key: fbus-telemetry-dev-key" \
  -d '{
    "tripId": "30000000-0000-0000-0000-000000000007",
    "vehicleCode": "01",
    "lat": 10.8781,
    "lng": 106.8062,
    "speedKmh": 34.5,
    "fuelLevelPct": 82.0,
    "currentStopOrder": 2,
    "headingDeg": 135.0
  }'
```

### Quy tắc kích hoạt cảnh báo & tương tác với hệ thống
| Tham số | Ý nghĩa & Hiệu ứng trên hệ thống F-BUS |
| :--- | :--- |
| `speedKmh < 12.0` | Tự động gắn cờ **`trafficJamAlert = true`** (cảnh báo kẹt xe trên màn hình Điều phối/Admin & tự động giãn ETA trên `/trips`). |
| `fuelLevelPct < 15.0` | Tự động gắn cờ **`lowFuelAlert = true`** (cảnh báo sắp hết nhiên liệu trên màn hình Điều phối/Admin). |
| `currentStopOrder` | Chỉ dùng để hiển thị vị trí trạm hiện tại của xe. **Không bao giờ** tự động đánh `NO_SHOW` hay đổi trạng thái vé của sinh viên (việc chốt trạm do Coordinator bấm tay). |
| `lat`, `lng`, `headingDeg` | Tọa độ WGS-84 & góc hướng xe (0–360°) vẽ trực tiếp lên bản đồ Leaflet. |
