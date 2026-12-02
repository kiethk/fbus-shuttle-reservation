import type { DiagramTabMeta, WalkthroughStep } from "../types/presentation";

export type LaneAccentKey = "orange" | "cyan" | "emerald" | "amber" | "violet";

export type LaneIconKey =
  | "student"
  | "webapp"
  | "api"
  | "external"
  | "db"
  | "ticket"
  | "notify"
  | "coordinator"
  | "statemachine";

export interface SwimlaneLane {
  id: string;
  title: string;
  subtitle: string;
  accent: LaneAccentKey;
  icon: LaneIconKey;
}

export interface SwimlaneStepNode {
  id: string;
  stepNumber: string;
  laneId: string;
  badge: string;
  title: string;
  lines: [string, string];
  walkthroughTitle: string;
  walkthroughSummary: string;
  ruleBadge: string;
  accent?: LaneAccentKey;
  incomingEdgeLabel?: string;
}

export interface SwimlaneInvariant {
  icon: "lock" | "shield" | "clock" | "zap";
  label: string;
  value: string;
}

export interface SwimlaneFlowDefinition {
  id: string;
  label: string;
  subtitle: string;
  assetBaseName: string;
  lanes: SwimlaneLane[];
  nodes: SwimlaneStepNode[];
  invariants: SwimlaneInvariant[];
}

export const SWIMLANE_FLOWS: SwimlaneFlowDefinition[] = [
  {
    id: "swimlane-auth-payos",
    label: "1. Auth OTP & PayOS / Ví",
    subtitle:
      "Đăng ký 1 MSSV ↔ 1 Email qua OTP, đăng nhập JWT RBAC và kích hoạt Thẻ Tuần/Tháng/Ví idempotent.",
    assetBaseName: "swimlane-auth-payos",
    lanes: [
      {
        id: "student",
        title: "Sinh viên",
        subtitle: "Trình duyệt / Mobile",
        accent: "orange",
        icon: "student",
      },
      {
        id: "webapp",
        title: "Web App (Next.js)",
        subtitle: "UI · Polling 3s",
        accent: "cyan",
        icon: "webapp",
      },
      {
        id: "api",
        title: "Spring Boot API",
        subtitle: "Auth · Pass · Wallet",
        accent: "emerald",
        icon: "api",
      },
      {
        id: "external",
        title: "SMTP & PayOS",
        subtitle: "Gmail TLS · Webhook",
        accent: "amber",
        icon: "external",
      },
      {
        id: "db",
        title: "PostgreSQL",
        subtitle: "ACID · Idempotent",
        accent: "violet",
        icon: "db",
      },
    ],
    nodes: [
      {
        id: "auth-step-1",
        stepNumber: "01",
        laneId: "student",
        badge: "BR-01",
        title: "Đăng ký OTP 1-1 MSSV",
        lines: ["Khóa 1 MSSV ↔ 1 Email qua SMTP", "Xác thực mã OTP 6 số (hạn 5p)"],
        walkthroughTitle: "Đăng ký khóa danh tính 1 MSSV ↔ 1 Email qua OTP",
        walkthroughSummary:
          "Sinh viên nhập MSSV, Email và mật khẩu tại /login. Hệ thống khóa cứng 1 MSSV ↔ 1 Email, gửi mã OTP 6 số qua Gmail SMTP (hạn 5 phút, tối đa 5 lần sai, cooldown gửi lại 60 giây).",
        ruleBadge: "BR-01 · 1 MSSV ↔ 1 Email · OTP 5p",
      },
      {
        id: "auth-step-2",
        stepNumber: "02",
        laneId: "api",
        badge: "JWT RBAC",
        title: "Đăng nhập & Cấp JWT",
        lines: ["Verify email, active & BCrypt", "Cấp JWT Bearer theo Role"],
        walkthroughTitle: "Đăng nhập Mật khẩu & Phân quyền JWT Bearer",
        walkthroughSummary:
          "Spring Boot xác thực email_verified = true, is_active = true và đối chiếu mật khẩu BCrypt, cấp JWT Bearer token gắn role STUDENT / COORDINATOR / ADMIN để bảo vệ mọi API.",
        ruleBadge: "JWT Bearer · RBAC Strict",
        incomingEdgeLabel: "OTP hợp lệ",
      },
      {
        id: "auth-step-3",
        stepNumber: "03",
        laneId: "webapp",
        badge: "GÓI & VÍ",
        title: "Chọn Thẻ Tuần/Tháng/Ví",
        lines: ["Tuần (7d·15k) · Tháng (30d·50k)", "Hoặc nạp Ví nội bộ F-BUS"],
        walkthroughTitle: "Chọn gói Thẻ Tuần, Thẻ Tháng hoặc Nạp Ví nội bộ",
        walkthroughSummary:
          "Trên trang /pass, sinh viên chọn mua Thẻ Tuần (7 ngày, 15.000đ), Thẻ Tháng (30 ngày, 50.000đ) hoặc Nạp Ví nội bộ F-BUS. Nút thanh toán lập tức disable chống bấm đúp (BR-10).",
        ruleBadge: "Tuần 15k · Tháng 50k · Ví F-BUS",
        incomingEdgeLabel: "Mở /pass",
      },
      {
        id: "auth-step-4",
        stepNumber: "04",
        laneId: "external",
        badge: "PAYOS QR",
        title: "Hủy PENDING & Tạo QR",
        lines: ["Hủy đơn cũ, giữ 1 PENDING/SV", "Tạo order_code & PayOS QR"],
        walkthroughTitle: "Hủy đơn PENDING cũ & Khởi tạo PayOS Payment Link",
        walkthroughSummary:
          "Hệ thống hủy giao dịch PENDING cũ (cả trong DB lẫn PayOS) để mỗi SV chỉ giữ tối đa 1 đơn chờ, sinh order_code duy nhất và gọi PayOS trả về mã QR chuyển khoản tức thì.",
        ruleBadge: "BR-02 · Max 1 PENDING / SV",
        incomingEdgeLabel: "POST checkout",
      },
      {
        id: "auth-step-5",
        stepNumber: "05",
        laneId: "api",
        badge: "HMAC-SHA256",
        title: "Polling 3s & Webhook",
        lines: ["FE polling PayOS mỗi 3 giây", "Webhook HMAC-SHA256 idempotent"],
        walkthroughTitle: "Polling 3s song song Webhook HMAC-SHA256 Idempotent",
        walkthroughSummary:
          "Web App chủ động polling trạng thái đơn mỗi 3 giây song song với PayOS Webhook xác thực chữ ký HMAC-SHA256. Transaction kiểm tra status = PENDING đảm bảo chỉ cộng quyền lợi đúng 1 lần.",
        ruleBadge: "HMAC-SHA256 · Idempotent TX",
        incomingEdgeLabel: "Quét QR",
      },
      {
        id: "auth-step-6",
        stepNumber: "06",
        laneId: "db",
        badge: "BR-02",
        title: "Kích hoạt & Cộng dồn hạn",
        lines: ["Chốt PAID · +7d / +30d / +Ví", "Cộng nối tiếp valid_until cũ"],
        walkthroughTitle: "Chốt PAID, kích hoạt thẻ & cộng dồn hạn sử dụng",
        walkthroughSummary:
          "PostgreSQL chốt payment_transactions = PAID, kích hoạt thẻ hoặc cộng số dư Ví nội bộ ngay lập tức. Nếu thẻ hiện tại vẫn còn hạn, thời gian mới được cộng dồn từ valid_until cũ (BR-02).",
        ruleBadge: "BR-02 · Cộng dồn valid_until",
        incomingEdgeLabel: "Status PAID",
      },
    ],
    invariants: [
      { icon: "shield", label: "Định danh", value: "1 MSSV ↔ 1 Email cố định" },
      { icon: "lock", label: "Thanh toán", value: "HMAC-SHA256 Idempotent" },
      { icon: "clock", label: "Đồng bộ", value: "Polling 3s + Webhook kép" },
      { icon: "zap", label: "Gia hạn", value: "Cộng dồn valid_until không mất ngày" },
    ],
  },
  {
    id: "swimlane-atomic-booking",
    label: "2. Đặt chỗ Atomic & FIFO",
    subtitle:
      "Cuộc đua đặt ghế cuối được tuần tự hóa bằng SELECT ... FOR UPDATE, nhánh Vé lẻ 10p & FIFO bất biến.",
    assetBaseName: "swimlane-atomic-booking",
    lanes: [
      {
        id: "students",
        title: "SV A & SV B (Đồng thời)",
        subtitle: "Tranh ghế cuối cùng lúc",
        accent: "orange",
        icon: "student",
      },
      {
        id: "api",
        title: "Spring Boot API",
        subtitle: "Validate · Reservation",
        accent: "cyan",
        icon: "api",
      },
      {
        id: "db",
        title: "PostgreSQL (FOR UPDATE)",
        subtitle: "Pessimistic Row Lock",
        accent: "violet",
        icon: "db",
      },
      {
        id: "ticket",
        title: "Vé QR & Backup Trip",
        subtitle: "FBUS-XXXX · Gợi ý ĐPV",
        accent: "emerald",
        icon: "ticket",
      },
    ],
    nodes: [
      {
        id: "book-step-1",
        stepNumber: "01",
        laneId: "students",
        badge: "RACE CONDITION",
        title: "SV A & SV B cùng đặt ghế cuối",
        lines: ["2 request POST /reservations đồng thời", "Chuyến chỉ còn đúng 1/30 ghế trống"],
        walkthroughTitle: "SV A & SV B cùng bấm đặt chiếc ghế cuối cùng",
        walkthroughSummary:
          "Hai sinh viên cùng gửi POST /api/reservations vào đúng thời điểm chuyến xe chỉ còn 1/30 ghế trống. Giao diện disable nút bấm ngay lập tức để chống double-submit (BR-10).",
        ruleBadge: "Concurrency Race · 1 Ghế cuối",
      },
      {
        id: "book-step-2",
        stepNumber: "02",
        laneId: "api",
        badge: "BR-03 · BR-04",
        title: "Check Strike, Thẻ & Trùng < 60p",
        lines: ["Chưa khóa Strike · Thẻ/Vé lẻ hợp lệ", "Không trùng chuyến cùng ngày < 60p"],
        walkthroughTitle: "Kiểm tra điều kiện đặt chỗ & chống trùng lịch",
        walkthroughSummary:
          "Spring Boot xác nhận tài khoản không bị khóa Strike, có Thẻ còn hạn (hoặc chọn mua Vé lẻ 7k trong vòng 48h), chưa đặt chuyến này, số lần hủy < 2 và không trùng giờ chuyến khác < 60 phút.",
        ruleBadge: "BR-03 · BR-04 · Anti-Overlap 60p",
        incomingEdgeLabel: "2 req // đồng thời",
      },
      {
        id: "book-step-3",
        stepNumber: "03",
        laneId: "db",
        badge: "BR-05 · LOCK",
        title: "SELECT ... FOR UPDATE khóa trips",
        lines: ["Khóa dòng chuyến (PESSIMISTIC_WRITE)", "SV A vào trước · SV B chờ nhả khóa"],
        walkthroughTitle: "Khóa bi quan dòng trips bằng SELECT ... FOR UPDATE",
        walkthroughSummary:
          "PostgreSQL thực thi SELECT * FROM trips WHERE id = $1 FOR UPDATE. Giao dịch của SV A chiếm khóa hàng trước để đếm ghế; giao dịch của SV B bị chặn tuần tự cho tới khi SV A commit (BR-05).",
        ruleBadge: "BR-05 · PESSIMISTIC_WRITE Lock",
        incomingEdgeLabel: "BEGIN TX",
      },
      {
        id: "book-step-4",
        stepNumber: "04",
        laneId: "ticket",
        badge: "CONFIRMED / 10p",
        title: "SV A nhận CONFIRMED + FBUS-XXXX",
        lines: ["Cấp ngay mã vé & QR khi còn ghế", "Nhánh Vé lẻ: giữ PENDING_PAYMENT 10p"],
        walkthroughTitle: "SV A nhận vé CONFIRMED + QR (hoặc giữ Vé lẻ 10 phút)",
        walkthroughSummary:
          "Vì confirmed_count < capacity, SV A nhận vé CONFIRMED kèm mã FBUS-XXXX & QR ngay. Nếu đặt bằng Vé lẻ 7k, hệ thống giữ ghế ở trạng thái PENDING_PAYMENT trong 10 phút để thanh toán PayOS/Ví.",
        ruleBadge: "CONFIRMED · Vé lẻ giữ chỗ 10p",
        incomingEdgeLabel: "Ghế 30/30 → SV A",
      },
      {
        id: "book-step-5",
        stepNumber: "05",
        laneId: "db",
        badge: "FIFO #1",
        title: "SV B hết ghế → waitlist_seq++",
        lines: ["confirmed_count == capacity (30/30)", "Tạo WAITLISTED #1 · ROW_NUMBER() động"],
        walkthroughTitle: "SV B nhận khóa sau, tự động vào WAITLISTED #1",
        walkthroughSummary:
          "Sau khi SV A commit, SV B nhận khóa và thấy xe đã đủ 30/30 ghế. Hệ thống tăng trip.waitlist_seq_counter + 1, cấp vé WAITLISTED #1 (thứ hạng tính động bằng ROW_NUMBER(), bất biến tuyệt đối).",
        ruleBadge: "BR-05 · Immutable FIFO Sequence",
        incomingEdgeLabel: "SV B nhận lock",
      },
      {
        id: "book-step-6",
        stepNumber: "06",
        laneId: "ticket",
        badge: "BACKUP TRIP",
        title: "Hàng chờ >= 10 → Backup Trip",
        lines: ["Hệ thống phát cảnh báo quá tải tuyến", "Gợi ý ĐPV mở nhanh Chuyến dự phòng"],
        walkthroughTitle: "Hàng chờ >= 10 kích hoạt gợi ý Chuyến dự phòng",
        walkthroughSummary:
          "Khi tổng số vé WAITLISTED của chuyến chạm ngưỡng >= 10 sinh viên, hệ thống hiển thị cảnh báo quá tải tuyến và gợi ý Điều phối viên tạo nhanh Chuyến dự phòng (Backup Trip) để giải tỏa bến.",
        ruleBadge: "Waitlist >= 10 · Backup Trip",
        incomingEdgeLabel: "Waitlist >= 10",
      },
    ],
    invariants: [
      { icon: "lock", label: "Row Lock", value: "SELECT ... FOR UPDATE trên trips" },
      { icon: "shield", label: "Zero Overbook", value: "1 CONFIRMED + 1 WAITLISTED #1" },
      { icon: "clock", label: "Vé lẻ 7k", value: "Giữ chỗ PENDING_PAYMENT 10 phút" },
      { icon: "zap", label: "Quá tải", value: "Waitlist >= 10 gợi ý Backup Trip" },
    ],
  },
  {
    id: "swimlane-cancel-promote",
    label: "3. Hủy vé, T-30p & Tự đôn #1",
    subtitle:
      "Khóa reservation FOR UPDATE chống đôn 2 lần, luật Strike T-30p, hoàn Ví nội bộ & đôn FIFO tự động.",
    assetBaseName: "swimlane-cancel-promote",
    lanes: [
      {
        id: "student",
        title: "Sinh viên",
        subtitle: "/my-tickets · Strike Appeal",
        accent: "orange",
        icon: "student",
      },
      {
        id: "api",
        title: "Spring Boot API",
        subtitle: "Cancel · Strike · FIFO",
        accent: "cyan",
        icon: "api",
      },
      {
        id: "db",
        title: "PostgreSQL (FOR UPDATE)",
        subtitle: "Reservation & Wallet TX",
        accent: "violet",
        icon: "db",
      },
      {
        id: "notify",
        title: "Notification & SMTP",
        subtitle: "In-app · Gmail TLS",
        accent: "emerald",
        icon: "notify",
      },
    ],
    nodes: [
      {
        id: "cancel-step-1",
        stepNumber: "01",
        laneId: "student",
        badge: "BR-10",
        title: "SV bấm Hủy vé (Disable button)",
        lines: ["Xác nhận hủy trên /my-tickets", "FE disable nút ngay chống bấm đúp"],
        walkthroughTitle: "Sinh viên xác nhận Hủy vé trên /my-tickets",
        walkthroughSummary:
          "Sinh viên chọn Hủy vé CONFIRMED hoặc WAITLISTED và xác nhận trên modal. Giao diện lập tức chuyển nút sang trạng thái disabled + loading để chặn double-submit ngay từ phía client (BR-10).",
        ruleBadge: "BR-10 · Anti Double-Submit",
      },
      {
        id: "cancel-step-2",
        stepNumber: "02",
        laneId: "db",
        badge: "BR-06 · 409",
        title: "Khóa reservation FOR UPDATE",
        lines: ["Khóa dòng vé chống 2 tab hủy đúp", "Request thứ 2 trả 409 Conflict"],
        walkthroughTitle: "Khóa dòng reservation FOR UPDATE chặn double-cancel",
        walkthroughSummary:
          "Backend khóa cứng bản ghi vé (SELECT ... FOR UPDATE) trước khi đổi trạng thái. Nếu SV mở 2 tab bấm hủy cùng lúc, request thứ 2 thấy trạng thái đã là CANCELLED và trả 409 Conflict — không bao giờ đôn 2 người (BR-06).",
        ruleBadge: "BR-06 · 409 Conflict · Anti Double-Promote",
        incomingEdgeLabel: "POST cancel",
      },
      {
        id: "cancel-step-3",
        stepNumber: "03",
        laneId: "api",
        badge: "BR-07 · STRIKE",
        title: "Kiểm tra T-30p & Luật 3-Strike",
        lines: ["Hủy muộn sau T-30p → +1 Strike", "3 Strike khóa 7d + mở đơn Admin"],
        walkthroughTitle: "Đánh giá mốc T-30p, phạt Strike & mở đơn khiếu nại",
        walkthroughSummary:
          "Nếu hủy vé CONFIRMED sau mốc T-30 phút, hệ thống cộng +1 Strike. Đủ 3 Strike sẽ khóa quyền đặt chỗ online 7 ngày (locked_until = NOW()+7d) và hiển thị form gửi đơn khiếu nại tới Admin (BR-07).",
        ruleBadge: "BR-07 · T-30p Cut-off · 3 Strikes = 7d",
        incomingEdgeLabel: "Check T-30p",
      },
      {
        id: "cancel-step-4",
        stepNumber: "04",
        laneId: "db",
        badge: "WALLET REFUND",
        title: "Hoàn tiền Vé lẻ vào Ví nội bộ",
        lines: ["Chốt CANCELLED & cancelled_at", "Hủy vé lẻ hợp lệ → cộng Ví F-BUS"],
        walkthroughTitle: "Chốt CANCELLED & Hoàn tiền Vé lẻ về Ví nội bộ F-BUS",
        walkthroughSummary:
          "PostgreSQL cập nhật vé sang CANCELLED kèm cancelled_at = NOW(). Nếu là vé lẻ hủy hợp lệ trước giờ quy định, tiền vé được hoàn tự động vào Ví nội bộ F-BUS trong cùng transaction.",
        ruleBadge: "Internal Wallet · Instant Refund",
        incomingEdgeLabel: "Vé lẻ hợp lệ",
      },
      {
        id: "cancel-step-5",
        stepNumber: "05",
        laneId: "api",
        badge: "FIFO PROMOTE",
        title: "Tự đôn MIN(waitlist_seq) lên #1",
        lines: ["Khi chưa Boarding (< T-15p)", "Chuyển #1 → CONFIRMED, giữ nguyên QR"],
        walkthroughTitle: "Tự động đôn người đứng đầu MIN(waitlist_seq)",
        walkthroughSummary:
          "Nếu vé hủy là CONFIRMED và chuyến chưa vào khung giờ Boarding (< T-15p, boarding_opened_at IS NULL), hệ thống khóa & đôn vé WAITLISTED có waitlist_seq nhỏ nhất lên CONFIRMED — giữ nguyên mã QR FBUS-XXXX.",
        ruleBadge: "MIN(waitlist_seq) · Giữ nguyên QR",
        incomingEdgeLabel: "Chưa Boarding",
      },
      {
        id: "cancel-step-6",
        stepNumber: "06",
        laneId: "notify",
        badge: "IN-APP + SMTP",
        title: "Gửi In-app & Email thông báo đôn",
        lines: ["Lưu bảng notifications (PROMOTED)", "Gửi Email SMTP báo 'Đã có chỗ!'"],
        walkthroughTitle: "Phát thông báo In-app & Email SMTP cho người được đôn",
        walkthroughSummary:
          "Hệ thống ghi bản ghi PROMOTED vào bảng notifications (bật chuông đỏ trên web) đồng thời gửi Email SMTP thông báo sinh viên #1 đã chính thức có chỗ trên chuyến xe.",
        ruleBadge: "In-app Bell + Gmail SMTP",
        incomingEdgeLabel: "Dispatch alert",
      },
    ],
    invariants: [
      { icon: "lock", label: "Anti-Double", value: "Reservation FOR UPDATE → 409" },
      { icon: "clock", label: "Mốc phạt", value: "Hủy sau T-30p → +1 Strike" },
      { icon: "shield", label: "Khóa 3-Strike", value: "Khóa 7 ngày + Khiếu nại Admin" },
      { icon: "zap", label: "Tự động đôn", value: "MIN(waitlist_seq) trước T-15p" },
    ],
  },
  {
    id: "swimlane-boarding-depart",
    label: "4. Điểm danh QR & Xuất bến",
    subtitle:
      "Mở Boarding T-15p, quét QR kiểm tra 7-State Machine, No-Show/Undo, vớt khách tại bến & chốt DEPARTED.",
    assetBaseName: "swimlane-boarding-depart",
    lanes: [
      {
        id: "student",
        title: "Sinh viên",
        subtitle: "QR FBUS-XXXX · MSSV",
        accent: "orange",
        icon: "student",
      },
      {
        id: "coordinator",
        title: "Điều phối viên (QR)",
        subtitle: "Camera · Đối chiếu",
        accent: "cyan",
        icon: "coordinator",
      },
      {
        id: "statemachine",
        title: "Spring Boot State Machine",
        subtitle: "7-State · BR-09",
        accent: "emerald",
        icon: "statemachine",
      },
      {
        id: "db",
        title: "PostgreSQL & Audit Log",
        subtitle: "DEPARTED · BR-08",
        accent: "violet",
        icon: "db",
      },
    ],
    nodes: [
      {
        id: "board-step-1",
        stepNumber: "01",
        laneId: "coordinator",
        badge: "T-15p · OPEN",
        title: "Mở Boarding & Thanh đối chiếu",
        lines: ["Từ T-15p dừng tự động đôn online", "Theo dõi Đã lên / Có chỗ / Sức chứa"],
        walkthroughTitle: "Mở phiên Boarding (>= T-15p) & Thanh đối chiếu thực tế",
        walkthroughSummary:
          "Điều phối viên mở Boarding (>= T-15p hoặc bật Demo Boarding). Hệ thống dừng đôn online tự động để tránh xung đột với vớt khách tại bến và hiển thị thanh đối chiếu Đã lên / Có chỗ / Sức chứa.",
        ruleBadge: "T-15p · Dừng đôn online",
      },
      {
        id: "board-step-2",
        stepNumber: "02",
        laneId: "statemachine",
        badge: "BR-09 · 7-STATE",
        title: "Quét QR & Check trip_id / State",
        lines: ["Xác thực đúng trip_id & 7-state", "Sai chuyến / Đã hủy → Báo đỏ ngay"],
        walkthroughTitle: "Quét QR camera kiểm tra trip_id & 7-State Machine",
        walkthroughSummary:
          "ĐPV quét mã QR (html5-qrcode) hoặc nhập MSSV/Mã vé. State Machine 7 trạng thái xác thực đúng trip_id và trạng thái hợp lệ (BR-09): vé CONFIRMED → BOARDED; vé sai chuyến hoặc đã hủy lập tức báo đỏ.",
        ruleBadge: "BR-09 · Anti Wrong-Trip · 7 States",
        incomingEdgeLabel: "Quét QR SV",
      },
      {
        id: "board-step-3",
        stepNumber: "03",
        laneId: "coordinator",
        badge: "NO_SHOW / UNDO",
        title: "Tick NO_SHOW (+1 Strike) & Undo",
        lines: ["Nhả 1 ghế trống thực tế cho bến", "Hoàn tác & gỡ Strike nếu SV chạy kịp"],
        walkthroughTitle: "Xử lý NO_SHOW giải phóng ghế & Hoàn tác nếu chạy kịp",
        walkthroughSummary:
          "Với sinh viên chưa tới khi đã vào giờ Boarding, ĐPV tick NO_SHOW (+1 Strike, giải phóng 1 ghế thực tế). Nếu SV chạy kịp khi xe vẫn còn ghế trống, ĐPV bấm Hoàn tác về BOARDED và tự động gỡ 1 Strike.",
        ruleBadge: "NO_SHOW (+1 Strike) · Undo Safe",
        incomingEdgeLabel: "Khách vắng",
      },
      {
        id: "board-step-4",
        stepNumber: "04",
        laneId: "student",
        badge: "CURBSIDE",
        title: "Vớt Waitlist QR & Đón Walk-in",
        lines: ["SV WAITLISTED quét QR tại cửa xe", "Còn ghế → đón Walk-in bằng MSSV"],
        walkthroughTitle: "Vớt Waitlist bằng QR tại cửa xe & Đón khách Walk-in",
        walkthroughSummary:
          "Khi ghế trống thực tế > 0, SV WAITLISTED đang đứng tại bến đưa QR quét thẳng lên BOARDED (không hủy vé chờ khác). Nếu còn ghế sau khi vớt Waitlist, ĐPV nhập MSSV đón Walk-in còn Thẻ tháng.",
        ruleBadge: "Waitlist QR Pickup · Walk-in MSSV",
        incomingEdgeLabel: "Ghế trống > 0",
      },
      {
        id: "board-step-5",
        stepNumber: "05",
        laneId: "statemachine",
        badge: "DEPARTED",
        title: "Bấm \"Xe đã xuất bến (DEPARTED)\"",
        lines: ["CONFIRMED còn sót → NO_SHOW (+1)", "WAITLISTED còn lại → EXPIRED"],
        walkthroughTitle: "Chốt xuất bến DEPARTED & đóng sổ toàn bộ vé còn lại",
        walkthroughSummary:
          "ĐPV bấm \"Xe đã xuất bến (DEPARTED)\" để khóa chuyến vĩnh viễn: toàn bộ vé CONFIRMED chưa lên xe tự động chuyển NO_SHOW (+1 Strike) và mọi vé WAITLISTED còn lại chuyển EXPIRED.",
        ruleBadge: "DEPARTED · Auto Closeout",
        incomingEdgeLabel: "Chốt chuyến",
      },
      {
        id: "board-step-6",
        stepNumber: "06",
        laneId: "db",
        badge: "BR-08 · AUDIT",
        title: "Ghi toàn bộ vào bảng audit_logs",
        lines: ["Lưu actor, action, old/new JSONB", "Đối soát minh bạch trên /admin"],
        walkthroughTitle: "Lưu vết toàn bộ lịch sử vận hành vào audit_logs",
        walkthroughSummary:
          "PostgreSQL ghi nhận đầy đủ actor_id, entity_id, action, reason và snapshot old_data / new_data (JSONB) vào audit_logs (BR-08) giúp Admin kiểm toán minh bạch mọi thao tác vận hành.",
        ruleBadge: "BR-08 · Immutable Audit Log",
        incomingEdgeLabel: "Commit & Log",
      },
    ],
    invariants: [
      { icon: "shield", label: "State Machine", value: "7 trạng thái · Anti Wrong-Trip" },
      { icon: "clock", label: "Boarding", value: "Mở T-15p · Hỗ trợ Undo No-Show" },
      { icon: "zap", label: "Vớt tại bến", value: "Waitlist QR trước · Walk-in sau" },
      { icon: "lock", label: "Kiểm toán", value: "Chốt DEPARTED + Full Audit Log" },
    ],
  },
];

export const SWIMLANE_TABS: DiagramTabMeta[] = SWIMLANE_FLOWS.map((flow) => ({
  id: flow.id,
  label: flow.label,
  subtitle: flow.subtitle,
  assetBaseName: flow.assetBaseName,
  steps: flow.nodes.map<WalkthroughStep>((node, idx) => ({
    id: node.id,
    title: `${node.stepNumber}. ${node.walkthroughTitle}`,
    summary: node.walkthroughSummary,
    ruleBadge: node.ruleBadge,
    activeNodeIds: [node.id],
    activeEdgeIds: idx > 0 ? [`edge-${flow.nodes[idx - 1].id}-${node.id}`] : [],
    activeLaneId: node.laneId,
  })),
}));
