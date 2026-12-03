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
    label: "1. Auth OTP & Thanh toán",
    subtitle: "Đăng ký OTP 1-1, phân quyền 1 ĐPV = 1 Xe và kích hoạt Thẻ / Ví qua chuyển khoản QR.",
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
        title: "SMTP & Thanh toán",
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
        badge: "OTP 1-1",
        title: "Đăng ký OTP 1-1 MSSV",
        lines: ["Khóa 1 MSSV ↔ 1 Email qua SMTP", "Xác thực mã OTP 6 số (hạn 5p)"],
        walkthroughTitle: "Đăng ký khóa 1 MSSV ↔ 1 Email qua Email OTP",
        walkthroughSummary:
          "Sinh viên nhập MSSV, Email và mật khẩu. Hệ thống gửi OTP 6 số qua Gmail SMTP để xác thực danh tính.",
        ruleBadge: "1 MSSV ↔ 1 Email · OTP 5p",
      },
      {
        id: "auth-step-2",
        stepNumber: "02",
        laneId: "api",
        badge: "JWT RBAC",
        title: "Đăng nhập & Phân quyền",
        lines: ["STUDENT · 1 ĐPV = 1 Xe · ADMIN", "Cấp JWT Bearer cho mọi API"],
        walkthroughTitle: "Đăng nhập JWT & RBAC (1 Điều phối viên = 1 Xe)",
        walkthroughSummary:
          "Xác thực BCrypt và cấp JWT Bearer token theo 3 vai trò; ĐPV chỉ điều hành các chuyến thuộc xe được gán.",
        ruleBadge: "JWT · 1 ĐPV = 1 Xe",
        incomingEdgeLabel: "OTP hợp lệ",
      },
      {
        id: "auth-step-3",
        stepNumber: "03",
        laneId: "webapp",
        badge: "GÓI & VÍ",
        title: "Chọn Thẻ Tuần/Tháng/Ví",
        lines: ["Thẻ Tuần (15k) · Tháng (50k)", "Hoặc nạp Ví F-BUS đặt vé lượt"],
        walkthroughTitle: "Chọn Thẻ Tuần/Tháng hoặc Nạp Ví F-BUS",
        walkthroughSummary:
          "Sinh viên chọn mua Thẻ Tuần (7 ngày), Thẻ Tháng (30 ngày) hoặc nạp tiền vào Ví F-BUS (chỉ trả tiền trước, không giữ chỗ ảo).",
        ruleBadge: "Tuần 15k · Tháng 50k · Ví",
        incomingEdgeLabel: "Mở /pass",
      },
      {
        id: "auth-step-4",
        stepNumber: "04",
        laneId: "external",
        badge: "QR PAY",
        title: "Tạo link Chuyển khoản QR",
        lines: ["Hủy đơn cũ, giữ max 1 đơn chờ", "Sinh order_code & QR chuyển khoản"],
        walkthroughTitle: "Khởi tạo mã QR chuyển khoản duy nhất",
        walkthroughSummary:
          "Hệ thống hủy đơn chờ cũ (nếu có), sinh order_code mới và trả về mã QR chuyển khoản tức thì.",
        ruleBadge: "Max 1 PENDING / SV",
        incomingEdgeLabel: "POST checkout",
      },
      {
        id: "auth-step-5",
        stepNumber: "05",
        laneId: "api",
        badge: "HMAC-SHA256",
        title: "Polling 3s & Webhook",
        lines: ["FE polling trạng thái mỗi 3 giây", "Webhook HMAC-SHA256 idempotent"],
        walkthroughTitle: "Polling 3s song song Webhook xác thực chữ ký",
        walkthroughSummary:
          "Web App tự kiểm tra mỗi 3 giây kết hợp Webhook HMAC-SHA256 đảm bảo chỉ kích hoạt quyền lợi đúng 1 lần.",
        ruleBadge: "HMAC-SHA256 · Idempotent",
        incomingEdgeLabel: "Quét QR",
      },
      {
        id: "auth-step-6",
        stepNumber: "06",
        laneId: "db",
        badge: "ACTIVE",
        title: "Kích hoạt Thẻ / Cộng Ví",
        lines: ["Chốt PAID · Cộng dồn hạn thẻ", "Hoặc cộng số dư Ví đặt vé ngay"],
        walkthroughTitle: "Chốt PAID, cộng dồn hạn thẻ hoặc số dư Ví",
        walkthroughSummary:
          "PostgreSQL chốt giao dịch PAID, cộng nối tiếp vào hạn thẻ cũ hoặc tăng số dư Ví F-BUS để sẵn sàng đặt vé.",
        ruleBadge: "Cộng dồn valid_until · Ví",
        incomingEdgeLabel: "Status PAID",
      },
    ],
    invariants: [],
  },
  {
    id: "swimlane-atomic-booking",
    label: "2. Tìm đường & Đặt chặng",
    subtitle: "Gợi ý lộ trình đa phương thức, khóa ghế theo từng chặng [lên → xuống) & hàng chờ FIFO.",
    assetBaseName: "swimlane-atomic-booking",
    lanes: [
      {
        id: "students",
        title: "SV A & SV B (Đồng thời)",
        subtitle: "Tìm đường & Đặt chặng",
        accent: "orange",
        icon: "student",
      },
      {
        id: "api",
        title: "Spring Boot API",
        subtitle: "Routing · Segment Check",
        accent: "cyan",
        icon: "api",
      },
      {
        id: "db",
        title: "PostgreSQL (FOR UPDATE)",
        subtitle: "Khóa ghế theo chặng",
        accent: "violet",
        icon: "db",
      },
      {
        id: "ticket",
        title: "Vé QR & Hàng chờ",
        subtitle: "FBUS-XXXX · FIFO",
        accent: "emerald",
        icon: "ticket",
      },
    ],
    nodes: [
      {
        id: "book-step-1",
        stepNumber: "01",
        laneId: "students",
        badge: "ROUTING",
        title: "Tìm đường (Bus + Metro)",
        lines: ["20 tuyến đa trạm + 14 ga Metro", "Chọn phương án Nhanh / Rẻ nhất"],
        walkthroughTitle: "Gợi ý lộ trình đa phương thức (20 tuyến + 14 ga Metro)",
        walkthroughSummary:
          "Routing Engine gợi ý lộ trình Nhanh nhất, Rẻ nhất hoặc kết hợp F-BUS + Metro Tuyến 1 kèm bản đồ 2D trực quan.",
        ruleBadge: "20 Tuyến · 14 Ga Metro",
      },
      {
        id: "book-step-2",
        stepNumber: "02",
        laneId: "api",
        badge: "INTERVAL",
        title: "Check Thẻ/Ví & Trùng chặng",
        lines: ["Trả trước bằng Thẻ hoặc Ví >= 7k", "Chặn giao khoảng [lên, xuống)"],
        walkthroughTitle: "Kiểm tra thanh toán trả trước & trùng khoảng chặng",
        walkthroughSummary:
          "Bỏ giữ chỗ ảo PENDING_PAYMENT: chỉ đặt khi có Thẻ hoặc Ví >= 7.000đ; kiểm tra trùng đúng khoảng thời gian ngồi trên xe.",
        ruleBadge: "Không giữ chỗ ảo · Cho phép nối chuyến",
        incomingEdgeLabel: "Chọn chặng",
      },
      {
        id: "book-step-3",
        stepNumber: "03",
        laneId: "db",
        badge: "FOR UPDATE",
        title: "Khóa chuyến & Đếm đoạn",
        lines: ["SELECT ... FOR UPDATE trên trips", "maxOccupiedOnRange([lên, xuống))"],
        walkthroughTitle: "Khóa dòng trips & kiểm tra sức chứa theo từng đoạn",
        walkthroughSummary:
          "PostgreSQL khóa dòng chuyến và tính số ghế đang chiếm cao nhất trên từng đoạn giữa trạm lên và trạm xuống.",
        ruleBadge: "SegmentOccupancyHelper",
        incomingEdgeLabel: "2 req // đồng thời",
      },
      {
        id: "book-step-4",
        stepNumber: "04",
        laneId: "ticket",
        badge: "CONFIRMED",
        title: "SV A nhận CONFIRMED + QR",
        lines: ["Thẻ (0đ) hoặc trừ thẳng Ví 7.000đ", "Cấp ngay mã FBUS-XXXX & QR"],
        walkthroughTitle: "SV A còn chỗ → trừ Ví/Thẻ & cấp CONFIRMED ngay",
        walkthroughSummary:
          "Khi mọi đoạn trên chặng còn chỗ, hệ thống trừ Ví (nếu vé lượt) và tạo thẳng vé CONFIRMED kèm mã QR.",
        ruleBadge: "CONFIRMED tức thì",
        incomingEdgeLabel: "Còn chỗ",
      },
      {
        id: "book-step-5",
        stepNumber: "05",
        laneId: "db",
        badge: "FIFO #1",
        title: "SV B kín đoạn → Hàng chờ",
        lines: ["Tăng waitlist_seq++ (miễn phí)", "Xếp hàng chờ FIFO theo chặng"],
        walkthroughTitle: "SV B vướng đoạn kín → vào WAITLISTED #1 miễn phí",
        walkthroughSummary:
          "Nếu bất kỳ đoạn nào đã đầy, SV B vào WAITLISTED miễn phí với thứ tự waitlist_seq tăng dần bất biến.",
        ruleBadge: "Immutable FIFO Sequence",
        incomingEdgeLabel: "Kín đoạn",
      },
      {
        id: "book-step-6",
        stepNumber: "06",
        laneId: "ticket",
        badge: "MULTI-SEG",
        title: "Hỗ trợ đi nhiều chặng / chuyến",
        lines: ["Partial index theo trạm lên", "Xuống trạm trước vẫn đặt tiếp được"],
        walkthroughTitle: "Cho phép đặt nhiều chặng rời nhau trên cùng chuyến",
        walkthroughSummary:
          "Unique index theo (trip_id, user_id, boarding_stop_order) chống đặt trùng trạm lên nhưng vẫn hỗ trợ nối chặng.",
        ruleBadge: "Multi-Segment Ready",
        incomingEdgeLabel: "Commit TX",
      },
    ],
    invariants: [],
  },
  {
    id: "swimlane-cancel-promote",
    label: "3. Hủy vé, T-30p & Đôn chặng",
    subtitle: "2 mốc thời gian gọn: hủy trước T-30p miễn phạt, hoàn Ví & tự đôn hàng chờ vừa khít chặng.",
    assetBaseName: "swimlane-cancel-promote",
    lanes: [
      {
        id: "student",
        title: "Sinh viên",
        subtitle: "Vé của tôi · Khiếu nại",
        accent: "orange",
        icon: "student",
      },
      {
        id: "api",
        title: "Spring Boot API",
        subtitle: "T-30p · Segment FIFO",
        accent: "cyan",
        icon: "api",
      },
      {
        id: "db",
        title: "PostgreSQL (FOR UPDATE)",
        subtitle: "Vé · Ví · Strike",
        accent: "violet",
        icon: "db",
      },
      {
        id: "notify",
        title: "Thông báo & Email",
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
        badge: "ANTI-DUP",
        title: "SV bấm Hủy vé (Disable nút)",
        lines: ["Xác nhận hủy trên /my-tickets", "Khóa nút ngay chống bấm đúp"],
        walkthroughTitle: "Sinh viên xác nhận hủy vé trên /my-tickets",
        walkthroughSummary:
          "Giao diện khóa nút ngay khi xác nhận hủy để ngăn gửi trùng yêu cầu từ client.",
        ruleBadge: "Disable on Submit",
      },
      {
        id: "cancel-step-2",
        stepNumber: "02",
        laneId: "db",
        badge: "FOR UPDATE",
        title: "Khóa reservation FOR UPDATE",
        lines: ["Chặn 2 tab hủy đúp cùng lúc", "Request thứ 2 trả 409 Conflict"],
        walkthroughTitle: "Khóa dòng reservation chống double-cancel",
        walkthroughSummary:
          "PostgreSQL khóa dòng vé trước khi xử lý; request thứ 2 nhận 409 Conflict để không bao giờ đôn 2 người.",
        ruleBadge: "409 Conflict · Anti Double-Promote",
        incomingEdgeLabel: "POST cancel",
      },
      {
        id: "cancel-step-3",
        stepNumber: "03",
        laneId: "api",
        badge: "MỐC T-30P",
        title: "Check 30p trước giờ qua trạm",
        lines: ["CONFIRMED muộn → +1 vi phạm", "WAITLISTED hủy luôn miễn phạt"],
        walkthroughTitle: "Kiểm tra mốc T-30p theo effectiveBoardingTime",
        walkthroughSummary:
          "Hủy CONFIRMED trong vòng 30 phút trước giờ xe qua trạm lên bị +1 vi phạm (3 lần khóa 7 ngày); vé chờ luôn miễn phạt.",
        ruleBadge: "T-30p theo trạm lên",
        incomingEdgeLabel: "Check mốc 30p",
      },
      {
        id: "cancel-step-4",
        stepNumber: "04",
        laneId: "db",
        badge: "HOÀN VÍ",
        title: "Hoàn Ví F-BUS (nếu trước T-30p)",
        lines: ["Chốt CANCELLED & cancelled_at", "Vé lượt trước T-30p → cộng Ví 7k"],
        walkthroughTitle: "Chốt CANCELLED & hoàn tiền vé lượt vào Ví F-BUS",
        walkthroughSummary:
          "Hủy vé lượt trước mốc 30 phút tự động hoàn 7.000đ vào Ví F-BUS ngay trong transaction.",
        ruleBadge: "Hoàn Ví nội bộ tức thì",
        incomingEdgeLabel: "Trước T-30p",
      },
      {
        id: "cancel-step-5",
        stepNumber: "05",
        laneId: "api",
        badge: "FIFO CHẶNG",
        title: "Đôn người chờ khớp chặng & Ví",
        lines: ["Duyệt waitlist_seq ASC vừa chặng", "Phải có Thẻ hoặc Ví >= 7k (trừ ngay)"],
        walkthroughTitle: "Tự động đôn FIFO theo chặng & kiểm tra đủ Thẻ/Ví",
        walkthroughSummary:
          "Duyệt hàng chờ theo thứ tự: chỉ đôn vé vừa khít đoạn trống và có sẵn Thẻ hoặc Ví >= 7.000đ (trừ tiền ngay, không đôn nợ).",
        ruleBadge: "Segment FIFO · Không đôn nợ",
        incomingEdgeLabel: "Tìm #1 hợp lệ",
      },
      {
        id: "cancel-step-6",
        stepNumber: "06",
        laneId: "notify",
        badge: "ALERT",
        title: "Báo In-app & Email đôn chỗ",
        lines: ["Bật chuông thông báo trên Web", "Gửi Email SMTP giữ nguyên QR"],
        walkthroughTitle: "Gửi thông báo In-app & Email cho người được đôn",
        walkthroughSummary:
          "Sinh viên được đôn nhận thông báo tức thì trên web và email kèm mã QR đã cấp.",
        ruleBadge: "In-app + Gmail SMTP",
        incomingEdgeLabel: "Notify #1",
      },
    ],
    invariants: [],
  },
  {
    id: "swimlane-boarding-depart",
    label: "4. Điểm danh Trạm & Đội xe 2D/3D",
    subtitle: "Đón khách 3 luồng tại bến, Chốt vắng mặt theo trạm k, Rời bến & Telemetry GPS 2D/3D.",
    assetBaseName: "swimlane-boarding-depart",
    lanes: [
      {
        id: "student",
        title: "Sinh viên",
        subtitle: "QR · MSSV · Khách mới",
        accent: "orange",
        icon: "student",
      },
      {
        id: "coordinator",
        title: "Điều phối viên (1 Xe)",
        subtitle: "Camera QR · Chốt trạm",
        accent: "cyan",
        icon: "coordinator",
      },
      {
        id: "statemachine",
        title: "State Machine & Map",
        subtitle: "Boarding · GPS 2D/3D",
        accent: "emerald",
        icon: "statemachine",
      },
      {
        id: "db",
        title: "PostgreSQL & Audit",
        subtitle: "Stop k → DEPARTED",
        accent: "violet",
        icon: "db",
      },
    ],
    nodes: [
      {
        id: "board-step-1",
        stepNumber: "01",
        laneId: "coordinator",
        badge: "TRẠM K",
        title: "Mở Boarding tại trạm k",
        lines: ["Đối chiếu theo chặng tại trạm k", "Quét QR / Nhập 1 ô Mã vé hoặc MSSV"],
        walkthroughTitle: "Mở phiên điểm danh & đối chiếu sức chứa tại trạm k",
        walkthroughSummary:
          "ĐPV mở điểm danh tại trạm đang dừng k, thanh đối chiếu hiển thị chính xác Đã lên + Chưa lên + Ghế trống = Sức chứa.",
        ruleBadge: "1 Ô chung Mã vé / MSSV",
      },
      {
        id: "board-step-2",
        stepNumber: "02",
        laneId: "statemachine",
        badge: "CHECK-IN",
        title: "Đón CONFIRMED & Vớt sớm",
        lines: ["Quét đúng chuyến → BOARDED ngay", "Còn ghế trên chặng → vớt được sớm"],
        walkthroughTitle: "Đón khách CONFIRMED (cả lên sớm) & vớt ghế trống",
        walkthroughSummary:
          "Vé CONFIRMED quét lên BOARDED (báo không thu tiền). Nếu chặng còn ghế trống thực tế, ĐPV được vớt ngay tại trạm.",
        ruleBadge: "Hỗ trợ lên trạm trước",
        incomingEdgeLabel: "Quét QR / MSSV",
      },
      {
        id: "board-step-3",
        stepNumber: "03",
        laneId: "student",
        badge: "3 LUỒNG",
        title: "Vớt Waitlist / Walk-in 3 luồng",
        lines: ["Thẻ (0đ) · Trừ Ví 7k · Thu tiền mặt", "Hỗ trợ khách chưa có tài khoản"],
        walkthroughTitle: "Xử lý thanh toán 3 trường hợp (kể cả Guest Walk-in)",
        walkthroughSummary:
          "Còn Thẻ → 0đ; Ví >= 7k → trừ Ví; Chưa có thẻ/tài khoản → Popup thu 7.000đ tiền mặt tại bến (lưu guest_student_id).",
        ruleBadge: "Thẻ / Ví / Tiền mặt · Guest",
        incomingEdgeLabel: "Walk-in / Chờ",
      },
      {
        id: "board-step-4",
        stepNumber: "04",
        laneId: "coordinator",
        badge: "CHỐT VẮNG",
        title: "Bấm \"Chốt vắng mặt\" tại trạm k",
        lines: ["CONFIRMED vắng → NO_SHOW nhả ghế", "WAITLISTED tại trạm → EXPIRED"],
        walkthroughTitle: "Chốt vắng mặt đúng giờ chạy tại trạm k",
        walkthroughSummary:
          "Không bấm No-show tay trước giờ chạy; đến giờ chạy bấm Chốt vắng mặt để giải phóng ghế ngay cho khách đang chờ tại bến.",
        ruleBadge: "Giải phóng ghế ngay tại bến",
        incomingEdgeLabel: "Đến giờ chạy",
      },
      {
        id: "board-step-5",
        stepNumber: "05",
        laneId: "statemachine",
        badge: "RỜI BẾN",
        title: "Xác nhận rời bến (k → k+1)",
        lines: ["Cập nhật tọa độ xe trên Map 2D/3D", "Trạm cuối → chốt DEPARTED + Strike"],
        walkthroughTitle: "Rời trạm k & đồng bộ Map Đội xe 2D/3D",
        walkthroughSummary:
          "Bấm Xác nhận rời bến chuyển xe sang trạm k+1 và cập nhật vị trí lên bản đồ 2D/3D; tới trạm cuối chốt DEPARTED và ghi Strike.",
        ruleBadge: "Live Fleet 2D/3D · DEPARTED",
        incomingEdgeLabel: "Xe lăn bánh",
      },
      {
        id: "board-step-6",
        stepNumber: "06",
        laneId: "db",
        badge: "AUDIT LOG",
        title: "Lưu Audit Log & Lịch sử vé",
        lines: ["Ghi nhận đầy đủ hành động vận hành", "SV qua trạm xuống → sang Lịch sử"],
        walkthroughTitle: "Ghi Audit Log & cập nhật tab Lịch sử vé tự động",
        walkthroughSummary:
          "Mọi thao tác vận hành lưu vào audit_logs; vé sinh viên tự động chuyển sang Lịch sử ngay khi xe qua trạm xuống.",
        ruleBadge: "Immutable Audit · Auto History",
        incomingEdgeLabel: "Commit TX",
      },
    ],
    invariants: [],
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
