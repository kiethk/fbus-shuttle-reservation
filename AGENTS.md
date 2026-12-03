# F-BUS Workspace Rules

1. **GitHub Project Sync:** Whenever a PR implementing tracked issues is merged into `dev`, immediately update the corresponding items on GitHub Project #5 (`kiethk/projects/5`) to `Done` (or `In progress` if partially done) and close completed issues.
2. **Customer-Facing Copy (No Vendor Names or Tech Jargon):** On all student-facing UI screens, modals, notifications, and error messages:
   - **Never mention third-party payment vendors or protocols** (`PayOS`, `VietQR`) — use plain Vietnamese such as *"Chuyển khoản QR"* or *"Thanh toán chuyển khoản"*.
   - **Never expose internal/technical jargon** (`T-30`, `ETA`, `Dijkstra`, `Trade-off`, internal route codes like `FB-03-IN`, raw `lat/lng` coordinates, or vehicle fuel costs) — write plain, natural Vietnamese a student understands immediately (e.g., *"trong vòng 30 phút trước giờ xe chạy"*, *"1 lần vi phạm"*, *"Nhanh nhất"*, *"Rẻ nhất"*).
