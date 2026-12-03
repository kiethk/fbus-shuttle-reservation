import type { DiagramTabMeta } from "../types/presentation";

export type AccentTone = "orange" | "sky" | "emerald" | "amber" | "violet";

export interface SysArchNode {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  x: number;
  y: number;
  w: number;
  h: number;
  shape: "rect" | "cylinder";
  accent: AccentTone;
  stepIndex: number;
}

export interface SysArchEdge {
  id: string;
  d: string;
  dashed?: boolean;
  labelLines: string[];
  labelX: number;
  labelY: number;
  labelW: number;
  accent: AccentTone;
}

export interface ContextEntity {
  id: string;
  name: string;
  roleTag: string;
  x: number;
  y: number;
  w: number;
  h: number;
  accent: AccentTone;
  stepIndex: number;
}

export interface ContextFlowEdge {
  id: string;
  d: string;
  labelLines: string[];
  labelX: number;
  labelY: number;
  labelW: number;
  accent: AccentTone;
  direction: "in" | "out";
}

export interface UseCaseActor {
  id: string;
  name: string;
  x: number;
  y: number;
  accent: AccentTone;
  stepIndex: number;
  isBase?: boolean;
}

export interface UseCaseItem {
  id: string;
  labelLines: string[];
  x: number;
  y: number;
  w: number;
  h: number;
  column: "primary" | "extension" | "shared";
  accent: AccentTone;
  stepIndex: number;
}

export interface UseCaseRelation {
  id: string;
  d: string;
  kind: "generalization" | "association" | "include" | "extend";
  label?: string;
  labelX?: number;
  labelY?: number;
  accent: AccentTone;
}

export const ARCHITECTURE_TABS: DiagramTabMeta[] = [
  {
    id: "system-architecture",
    label: "System Architecture",
    subtitle: "Cloud Vercel–Render & Tích hợp SMTP, PayOS, GPS-Bus 2D/3D",
    assetBaseName: "system-architecture",
    steps: [
      {
        id: "arch-step-1",
        title: "Client ↔ Vercel Frontend (HTTPS)",
        summary:
          "Next.js, React, Tailwind & MapLibre 2D/3D phục vụ Student, Coordinator (1 Xe) và Admin.",
        ruleBadge: "Next.js · MapLibre 2D/3D",
        activeNodeIds: ["client-box", "fe-app"],
        activeEdgeIds: ["e-client-fe", "e-fe-client"],
      },
      {
        id: "arch-step-2",
        title: "Frontend ↔ Spring Boot API (JWT)",
        summary:
          "REST API kèm JWT RBAC xử lý Tìm đường đa phương thức, Đặt chặng, Boarding & Admin 5 tab.",
        ruleBadge: "Spring Boot 3 · JWT RBAC",
        activeNodeIds: ["fe-app", "be-api"],
        activeEdgeIds: ["e-fe-be", "e-be-fe"],
      },
      {
        id: "arch-step-3",
        title: "Spring Boot ↔ PostgreSQL (FOR UPDATE)",
        summary:
          "Khóa bi quan SELECT ... FOR UPDATE đảm bảo 0 Overbooking trên từng đoạn [lên → xuống).",
        ruleBadge: "JDBC · Segment FOR UPDATE",
        activeNodeIds: ["be-api", "db-pg"],
        activeEdgeIds: ["e-be-db", "e-db-be"],
      },
      {
        id: "arch-step-4",
        title: "Spring Boot → Gmail SMTP (OTP & Cảnh báo)",
        summary:
          "Gửi mã OTP (1 MSSV ↔ 1 Email), thông báo đôn FIFO và nhắc mốc T-30p qua TLS.",
        ruleBadge: "SMTP / TLS · Transactional",
        activeNodeIds: ["be-api", "ext-smtp"],
        activeEdgeIds: ["e-be-smtp"],
      },
      {
        id: "arch-step-5",
        title: "Spring Boot ↔ PayOS (QR & HMAC Webhook)",
        summary:
          "Tạo QR mua Thẻ Tuần/Tháng hoặc Nạp Ví F-BUS; Webhook HMAC-SHA256 xác nhận idempotent.",
        ruleBadge: "HMAC-SHA256 · Idempotent",
        activeNodeIds: ["be-api", "ext-payos"],
        activeEdgeIds: ["e-be-payos", "e-payos-be"],
      },
      {
        id: "arch-step-6",
        title: "Spring Boot ↔ GPS-Bus 2D/3D Telemetry",
        summary:
          "Đồng bộ tốc độ, nhiên liệu, vị trí từng trạm và nhúng bản đồ 3D cho Live Fleet.",
        ruleBadge: "Live Telemetry · 2D/3D Map",
        activeNodeIds: ["be-api", "ext-gps"],
        activeEdgeIds: ["e-be-gps", "e-gps-be"],
      },
    ],
  },
  {
    id: "context-diagram",
    label: "Context Diagram (DFD-0)",
    subtitle: "Biểu đồ ngữ cảnh & 10 luồng dữ liệu hai chiều chuẩn DFD Level 0",
    assetBaseName: "context-diagram",
    steps: [
      {
        id: "ctx-step-1",
        title: "Student ↔ F-BUS System",
        summary:
          "Tìm đường Bus/Metro, đặt/hủy vé theo chặng, mua thẻ & theo dõi vị trí xe 2D realtime.",
        ruleBadge: "External Entity · Student",
        activeNodeIds: ["ctx-student", "ctx-system"],
        activeEdgeIds: ["df-stu-sys", "df-sys-stu"],
      },
      {
        id: "ctx-step-2",
        title: "Coordinator ↔ F-BUS System",
        summary:
          "Điều hành chuyến theo xe (1 ĐPV = 1 Xe), quét QR, vớt 3 luồng, chốt vắng mặt & rời trạm.",
        ruleBadge: "External Entity · Coordinator",
        activeNodeIds: ["ctx-coordinator", "ctx-system"],
        activeEdgeIds: ["df-coord-sys", "df-sys-coord"],
      },
      {
        id: "ctx-step-3",
        title: "Admin ↔ F-BUS System",
        summary:
          "Quản lý 20 Tuyến/20 Xe, phân công ĐPV, theo dõi Đội xe 2D/3D, duyệt Strike & Audit Log.",
        ruleBadge: "External Entity · Admin",
        activeNodeIds: ["ctx-admin", "ctx-system"],
        activeEdgeIds: ["df-admin-sys", "df-sys-admin"],
      },
      {
        id: "ctx-step-4",
        title: "F-BUS System ↔ Email Service",
        summary:
          "Gửi mã OTP đăng ký và email thông báo (đôn FIFO, nhắc T-30p, thay đổi chuyến).",
        ruleBadge: "External System · SMTP",
        activeNodeIds: ["ctx-email", "ctx-system"],
        activeEdgeIds: ["df-sys-email", "df-email-sys"],
      },
      {
        id: "ctx-step-5",
        title: "F-BUS System ↔ PayOS Gateway",
        summary:
          "Tạo QR mua Thẻ Tuần/Tháng hoặc Nạp Ví và nhận Webhook PAID xác thực HMAC-SHA256.",
        ruleBadge: "External System · PayOS",
        activeNodeIds: ["ctx-payos", "ctx-system"],
        activeEdgeIds: ["df-sys-payos", "df-payos-sys"],
      },
    ],
  },
  {
    id: "use-case-diagram",
    label: "Use Case Overview",
    subtitle: "Phân cấp 4 Actor & quan hệ <<include>> / <<extend>> theo hệ thống mới",
    assetBaseName: "use-case-diagram",
    steps: [
      {
        id: "uc-step-1",
        title: "Auth & Kế thừa Base Actor (User)",
        summary:
          "Student, Coordinator và Admin kế thừa User để dùng chung Đăng nhập / Đăng xuất JWT.",
        ruleBadge: "RBAC · Generalization",
        activeNodeIds: [
          "actor-user",
          "actor-student",
          "actor-coordinator",
          "actor-admin",
          "uc-login",
        ],
        activeEdgeIds: [
          "gen-stu-user",
          "gen-coord-user",
          "gen-admin-user",
          "assoc-user-login",
        ],
      },
      {
        id: "uc-step-2",
        title: "Hành trình Sinh viên (Student Journey)",
        summary:
          "Đăng ký OTP, mua Thẻ/Nạp Ví, tìm lộ trình Metro, đặt/hủy theo chặng, đôn FIFO & gửi đơn Strike.",
        ruleBadge: "7 Use Cases · Segment FIFO",
        activeNodeIds: [
          "actor-student",
          "uc-register",
          "uc-buy-pass",
          "uc-search-tickets",
          "uc-book-seat",
          "uc-cancel-res",
          "uc-view-notif",
          "uc-submit-appeal",
          "uc-pay-single",
          "uc-auto-promote",
          "uc-notify",
          "uc-payos-process",
        ],
        activeEdgeIds: [
          "assoc-stu-reg",
          "assoc-stu-pass",
          "assoc-stu-search",
          "assoc-stu-book",
          "assoc-stu-cancel",
          "assoc-stu-notif",
          "assoc-stu-appeal",
          "inc-reg-notify",
          "inc-pass-payos",
          "ext-single-book",
          "inc-single-payos",
          "ext-promote-cancel",
          "inc-promote-notify",
        ],
      },
      {
        id: "uc-step-3",
        title: "Vận hành Điều phối viên (1 ĐPV = 1 Xe)",
        summary:
          "Quản lý chuyến của xe được gán, quét QR, vớt 3 luồng, chốt vắng mặt & rời từng trạm k.",
        ruleBadge: "4 Core + 3 Extensions",
        activeNodeIds: [
          "actor-coordinator",
          "uc-manage-trips",
          "uc-boarding-qr",
          "uc-depart-trip",
          "uc-trigger-rem",
          "uc-backup-trip",
          "uc-pickup-walkin",
          "uc-noshow",
          "uc-audit-log",
        ],
        activeEdgeIds: [
          "assoc-coord-trips",
          "assoc-coord-board",
          "assoc-coord-depart",
          "assoc-coord-rem",
          "ext-backup-trips",
          "ext-walkin-board",
          "ext-noshow-board",
          "inc-depart-audit",
        ],
      },
      {
        id: "uc-step-4",
        title: "Quản trị Hệ thống (Admin 5 Tab)",
        summary:
          "Quản lý Tuyến/Xe/ĐPV, theo dõi Đội xe 2D/3D, duyệt Strike, đối soát PayOS & Audit Log.",
        ruleBadge: "Governance · Full Audit Log",
        activeNodeIds: [
          "actor-admin",
          "uc-manage-loc-coord",
          "uc-review-appeals",
          "uc-reconcile-stats",
          "uc-configs-audit",
          "uc-audit-log",
        ],
        activeEdgeIds: [
          "assoc-admin-loc",
          "assoc-admin-appeals",
          "assoc-admin-stats",
          "assoc-admin-configs",
          "inc-loc-audit",
          "inc-appeals-audit",
        ],
      },
    ],
  },
];

// =============================================================================
// 1. SYSTEM ARCHITECTURE GEOMETRY (viewBox: 0 0 1160 640)
// =============================================================================

export const SYS_ARCH_NODES: SysArchNode[] = [
  {
    id: "client-box",
    title: "User Devices",
    subtitle: "Browser: Student / Coordinator / Admin",
    badge: "CLIENT LAYER",
    x: 56,
    y: 52,
    w: 298,
    h: 108,
    shape: "rect",
    accent: "orange",
    stepIndex: 0,
  },
  {
    id: "fe-app",
    title: "Web Application",
    subtitle: "Next.js · MapLibre 2D/3D",
    badge: "VERCEL EDGE",
    x: 80,
    y: 316,
    w: 250,
    h: 132,
    shape: "rect",
    accent: "sky",
    stepIndex: 1,
  },
  {
    id: "be-api",
    title: "Backend REST API",
    subtitle: "Spring Boot · Routing · Segment Lock",
    badge: "RENDER SERVICE",
    x: 530,
    y: 298,
    w: 560,
    h: 92,
    shape: "rect",
    accent: "emerald",
    stepIndex: 1,
  },
  {
    id: "db-pg",
    title: "Application Database",
    subtitle: "PostgreSQL · Segment FOR UPDATE",
    badge: "PERSISTENCE",
    x: 663,
    y: 478,
    w: 294,
    h: 96,
    shape: "cylinder",
    accent: "violet",
    stepIndex: 2,
  },
  {
    id: "ext-smtp",
    title: "Gmail SMTP",
    subtitle: "OTP & Thông báo",
    badge: "EMAIL",
    x: 508,
    y: 64,
    w: 192,
    h: 98,
    shape: "rect",
    accent: "amber",
    stepIndex: 3,
  },
  {
    id: "ext-payos",
    title: "PayOS Gateway",
    subtitle: "QR & HMAC Webhook",
    badge: "PAYMENT",
    x: 714,
    y: 64,
    w: 192,
    h: 98,
    shape: "rect",
    accent: "orange",
    stepIndex: 4,
  },
  {
    id: "ext-gps",
    title: "GPS-Bus 2D/3D",
    subtitle: "Vị trí · Tốc độ · 3D",
    badge: "TELEMETRY",
    x: 920,
    y: 64,
    w: 192,
    h: 98,
    shape: "rect",
    accent: "sky",
    stepIndex: 5,
  },
];

export const SYS_ARCH_EDGES: SysArchEdge[] = [
  {
    id: "e-client-fe",
    d: "M 136 160 L 136 310",
    labelLines: ["Page Request", "[HTTPS]"],
    labelX: 136,
    labelY: 214,
    labelW: 118,
    accent: "orange",
  },
  {
    id: "e-fe-client",
    d: "M 274 316 L 274 166",
    dashed: true,
    labelLines: ["HTML / JS", "[HTTPS]"],
    labelX: 274,
    labelY: 214,
    labelW: 108,
    accent: "sky",
  },
  {
    id: "e-fe-be",
    d: "M 330 336 L 524 336",
    labelLines: ["API Request [HTTPS]"],
    labelX: 422,
    labelY: 320,
    labelW: 136,
    accent: "sky",
  },
  {
    id: "e-be-fe",
    d: "M 530 378 L 336 378",
    dashed: true,
    labelLines: ["JSON Response"],
    labelX: 422,
    labelY: 394,
    labelW: 124,
    accent: "emerald",
  },
  {
    id: "e-be-db",
    d: "M 740 390 L 740 472",
    labelLines: ["SQL Query [JDBC]"],
    labelX: 718,
    labelY: 438,
    labelW: 134,
    accent: "violet",
  },
  {
    id: "e-db-be",
    d: "M 880 478 L 880 396",
    dashed: true,
    labelLines: ["Result Set"],
    labelX: 900,
    labelY: 438,
    labelW: 96,
    accent: "emerald",
  },
  {
    id: "e-be-smtp",
    d: "M 604 298 L 604 168",
    labelLines: ["Send Email", "[SMTP / TLS]"],
    labelX: 604,
    labelY: 222,
    labelW: 120,
    accent: "amber",
  },
  {
    id: "e-be-payos",
    d: "M 762 298 L 762 168",
    labelLines: ["Payment API"],
    labelX: 750,
    labelY: 210,
    labelW: 96,
    accent: "orange",
  },
  {
    id: "e-payos-be",
    d: "M 858 162 L 858 292",
    dashed: true,
    labelLines: ["Webhook"],
    labelX: 858,
    labelY: 242,
    labelW: 86,
    accent: "emerald",
  },
  {
    id: "e-be-gps",
    d: "M 968 298 L 968 168",
    labelLines: ["Sync State"],
    labelX: 964,
    labelY: 210,
    labelW: 88,
    accent: "sky",
  },
  {
    id: "e-gps-be",
    d: "M 1064 162 L 1064 292",
    dashed: true,
    labelLines: ["GPS / 3D"],
    labelX: 1064,
    labelY: 242,
    labelW: 84,
    accent: "emerald",
  },
];

// =============================================================================
// 2. CONTEXT DIAGRAM (DFD LEVEL 0) GEOMETRY (viewBox: 0 0 1160 660)
// =============================================================================

export const CONTEXT_SYSTEM_CIRCLE = {
  id: "ctx-system",
  cx: 580,
  cy: 292,
  r: 96,
};

export const CONTEXT_ENTITIES: ContextEntity[] = [
  {
    id: "ctx-student",
    name: "Student",
    roleTag: "INTERNAL ACTOR",
    x: 24,
    y: 104,
    w: 184,
    h: 58,
    accent: "orange",
    stepIndex: 0,
  },
  {
    id: "ctx-coordinator",
    name: "Coordinator",
    roleTag: "INTERNAL ACTOR",
    x: 24,
    y: 416,
    w: 184,
    h: 58,
    accent: "sky",
    stepIndex: 1,
  },
  {
    id: "ctx-admin",
    name: "Admin",
    roleTag: "INTERNAL ACTOR",
    x: 488,
    y: 576,
    w: 184,
    h: 58,
    accent: "violet",
    stepIndex: 2,
  },
  {
    id: "ctx-email",
    name: "Email Service",
    roleTag: "EXTERNAL SYSTEM",
    x: 952,
    y: 104,
    w: 184,
    h: 58,
    accent: "amber",
    stepIndex: 3,
  },
  {
    id: "ctx-payos",
    name: "PayOS Gateway",
    roleTag: "EXTERNAL SYSTEM",
    x: 952,
    y: 416,
    w: 184,
    h: 58,
    accent: "emerald",
    stepIndex: 4,
  },
];

export const CONTEXT_FLOW_EDGES: ContextFlowEdge[] = [
  {
    id: "df-stu-sys",
    d: "M 208 122 Q 372 72 518 214",
    labelLines: ["Tìm đường, Đặt / Hủy chặng,", "Mua thẻ Tuần/Tháng, Khiếu nại"],
    labelX: 356,
    labelY: 98,
    labelW: 214,
    accent: "orange",
    direction: "in",
  },
  {
    id: "df-sys-stu",
    d: "M 488 264 Q 332 272 162 166",
    labelLines: ["Lộ trình Metro, Vé QR & FIFO,", "Vị trí xe 2D, Số dư Ví"],
    labelX: 340,
    labelY: 230,
    labelW: 202,
    accent: "orange",
    direction: "out",
  },
  {
    id: "df-coord-sys",
    d: "M 162 414 Q 332 316 488 320",
    labelLines: ["Quản lý theo xe (1-1), Quét QR,", "Chốt trạm & Vớt 3 luồng"],
    labelX: 340,
    labelY: 352,
    labelW: 212,
    accent: "sky",
    direction: "in",
  },
  {
    id: "df-sys-coord",
    d: "M 518 370 Q 372 504 208 460",
    labelLines: ["Danh sách chặng & Hàng chờ,", "Telemetry xe & Kết quả QR"],
    labelX: 356,
    labelY: 476,
    labelW: 214,
    accent: "sky",
    direction: "out",
  },
  {
    id: "df-admin-sys",
    d: "M 546 576 L 546 388",
    labelLines: ["20 Tuyến / Xe, Phân công ĐPV,", "Duyệt Strike, Chuẩn bị Demo"],
    labelX: 432,
    labelY: 540,
    labelW: 196,
    accent: "violet",
    direction: "in",
  },
  {
    id: "df-sys-admin",
    d: "M 614 388 L 614 570",
    labelLines: ["Đội xe 2D/3D, Audit Log,", "Đối soát PayOS"],
    labelX: 718,
    labelY: 540,
    labelW: 174,
    accent: "violet",
    direction: "out",
  },
  {
    id: "df-sys-email",
    d: "M 642 214 Q 788 72 946 122",
    labelLines: ["Gửi mã OTP & Email thông báo", "(Đôn FIFO, T-30p, Đổi chuyến)"],
    labelX: 804,
    labelY: 98,
    labelW: 244,
    accent: "amber",
    direction: "out",
  },
  {
    id: "df-email-sys",
    d: "M 998 162 Q 828 272 678 264",
    labelLines: ["Trạng thái gửi email", "(Thành công / Lỗi)"],
    labelX: 824,
    labelY: 230,
    labelW: 186,
    accent: "amber",
    direction: "in",
  },
  {
    id: "df-sys-payos",
    d: "M 672 320 Q 828 316 994 412",
    labelLines: ["Tạo link / QR thanh toán,", "Truy vấn trạng thái đơn"],
    labelX: 824,
    labelY: 352,
    labelW: 204,
    accent: "emerald",
    direction: "out",
  },
  {
    id: "df-payos-sys",
    d: "M 952 460 Q 788 504 646 374",
    labelLines: ["Link / QR thanh toán,", "Webhook xác nhận PAID"],
    labelX: 804,
    labelY: 476,
    labelW: 204,
    accent: "emerald",
    direction: "in",
  },
];

// =============================================================================
// 3. USE CASE DIAGRAM GEOMETRY (viewBox: 0 0 1200 760)
// =============================================================================

export const USE_CASE_ACTORS: UseCaseActor[] = [
  { id: "actor-user", name: "User", x: 52, y: 74, accent: "amber", stepIndex: 0, isBase: true },
  { id: "actor-student", name: "Student", x: 136, y: 248, accent: "orange", stepIndex: 1 },
  { id: "actor-coordinator", name: "Coordinator", x: 136, y: 466, accent: "sky", stepIndex: 2 },
  { id: "actor-admin", name: "Admin", x: 136, y: 638, accent: "violet", stepIndex: 3 },
];

export const USE_CASE_ITEMS: UseCaseItem[] = [
  // Band 1: Base User
  {
    id: "uc-login",
    labelLines: ["Đăng nhập / Đăng xuất (JWT)"],
    x: 242,
    y: 66,
    w: 264,
    h: 34,
    column: "primary",
    accent: "amber",
    stepIndex: 0,
  },

  // Band 2: Student Primary (7 use cases)
  {
    id: "uc-register",
    labelLines: ["Đăng ký tài khoản (Email OTP)"],
    x: 242,
    y: 126,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-buy-pass",
    labelLines: ["Mua / Gia hạn Thẻ tuần & Thẻ tháng"],
    x: 242,
    y: 162,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-search-tickets",
    labelLines: ["Tìm đường (Metro), Vé QR & Ví"],
    x: 242,
    y: 198,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-book-seat",
    labelLines: ["Đặt theo chặng / Chờ FIFO"],
    x: 242,
    y: 234,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-cancel-res",
    labelLines: ["Hủy đặt chỗ & Hoàn Ví"],
    x: 242,
    y: 270,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-view-notif",
    labelLines: ["Xem thông báo & Theo dõi xe 2D"],
    x: 242,
    y: 306,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-submit-appeal",
    labelLines: ["Gửi đơn xin mở khóa Strike"],
    x: 242,
    y: 342,
    w: 264,
    h: 30,
    column: "primary",
    accent: "orange",
    stepIndex: 1,
  },

  // Band 3: Coordinator Primary (4 use cases)
  {
    id: "uc-manage-trips",
    labelLines: ["Quản lý chuyến theo Xe (1-1)"],
    x: 242,
    y: 398,
    w: 264,
    h: 30,
    column: "primary",
    accent: "sky",
    stepIndex: 2,
  },
  {
    id: "uc-boarding-qr",
    labelLines: ["Quét QR & Điểm danh trạm k"],
    x: 242,
    y: 434,
    w: 264,
    h: 30,
    column: "primary",
    accent: "sky",
    stepIndex: 2,
  },
  {
    id: "uc-depart-trip",
    labelLines: ["Rời trạm & Xuất bến (DEPARTED)"],
    x: 242,
    y: 470,
    w: 264,
    h: 30,
    column: "primary",
    accent: "sky",
    stepIndex: 2,
  },
  {
    id: "uc-trigger-rem",
    labelLines: ["Theo dõi Đội xe 2D/3D & T-30p"],
    x: 242,
    y: 506,
    w: 264,
    h: 30,
    column: "primary",
    accent: "sky",
    stepIndex: 2,
  },

  // Band 4: Admin Primary (4 use cases)
  {
    id: "uc-manage-loc-coord",
    labelLines: ["20 Tuyến/Xe, Trạm & Gán ĐPV"],
    x: 242,
    y: 570,
    w: 264,
    h: 30,
    column: "primary",
    accent: "violet",
    stepIndex: 3,
  },
  {
    id: "uc-review-appeals",
    labelLines: ["Duyệt Strike & Chuẩn bị Demo"],
    x: 242,
    y: 606,
    w: 264,
    h: 30,
    column: "primary",
    accent: "violet",
    stepIndex: 3,
  },
  {
    id: "uc-reconcile-stats",
    labelLines: ["Đội xe 2D/3D & Đối soát PayOS"],
    x: 242,
    y: 642,
    w: 264,
    h: 30,
    column: "primary",
    accent: "violet",
    stepIndex: 3,
  },
  {
    id: "uc-configs-audit",
    labelLines: ["Cấu hình & Xem Audit Log"],
    x: 242,
    y: 678,
    w: 264,
    h: 30,
    column: "primary",
    accent: "violet",
    stepIndex: 3,
  },

  // Column 2: Domain Extensions (5 use cases)
  {
    id: "uc-pay-single",
    labelLines: ["Trừ Ví F-BUS vé lượt (7k)"],
    x: 618,
    y: 232,
    w: 222,
    h: 34,
    column: "extension",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-auto-promote",
    labelLines: ["Tự động đôn FIFO theo chặng"],
    x: 618,
    y: 274,
    w: 222,
    h: 34,
    column: "extension",
    accent: "orange",
    stepIndex: 1,
  },
  {
    id: "uc-backup-trip",
    labelLines: ["Chuyến tăng cường (Xe 19/20)"],
    x: 618,
    y: 396,
    w: 222,
    h: 34,
    column: "extension",
    accent: "sky",
    stepIndex: 2,
  },
  {
    id: "uc-pickup-walkin",
    labelLines: ["Vớt chờ / Walk-in 3 luồng"],
    x: 618,
    y: 436,
    w: 222,
    h: 34,
    column: "extension",
    accent: "sky",
    stepIndex: 2,
  },
  {
    id: "uc-noshow",
    labelLines: ["Chốt vắng mặt tại trạm k"],
    x: 618,
    y: 478,
    w: 222,
    h: 34,
    column: "extension",
    accent: "sky",
    stepIndex: 2,
  },

  // Column 3: Shared Included Services (3 use cases)
  {
    id: "uc-notify",
    labelLines: ["Gửi thông báo", "(Email & In-app)"],
    x: 926,
    y: 122,
    w: 214,
    h: 44,
    column: "shared",
    accent: "amber",
    stepIndex: 1,
  },
  {
    id: "uc-payos-process",
    labelLines: ["Thanh toán PayOS / Ví"],
    x: 926,
    y: 204,
    w: 214,
    h: 42,
    column: "shared",
    accent: "emerald",
    stepIndex: 1,
  },
  {
    id: "uc-audit-log",
    labelLines: ["Ghi nhật ký Audit Log"],
    x: 926,
    y: 578,
    w: 214,
    h: 44,
    column: "shared",
    accent: "violet",
    stepIndex: 3,
  },
];

export const USE_CASE_RELATIONS: UseCaseRelation[] = [
  // Generalizations (hollow triangle arrows pointing up to User)
  { id: "gen-stu-user", d: "M 114 248 L 52 248 L 52 114", kind: "generalization", accent: "amber" },
  { id: "gen-coord-user", d: "M 114 466 L 52 466 L 52 114", kind: "generalization", accent: "amber" },
  { id: "gen-admin-user", d: "M 114 638 L 52 638 L 52 114", kind: "generalization", accent: "amber" },

  // Associations: User -> Login
  { id: "assoc-user-login", d: "M 74 83 L 242 83", kind: "association", accent: "amber" },

  // Associations: Student -> 7 primary use cases
  { id: "assoc-stu-reg", d: "M 158 242 L 242 141", kind: "association", accent: "orange" },
  { id: "assoc-stu-pass", d: "M 158 245 L 242 177", kind: "association", accent: "orange" },
  { id: "assoc-stu-search", d: "M 158 248 L 242 213", kind: "association", accent: "orange" },
  { id: "assoc-stu-book", d: "M 158 250 L 242 249", kind: "association", accent: "orange" },
  { id: "assoc-stu-cancel", d: "M 158 253 L 242 285", kind: "association", accent: "orange" },
  { id: "assoc-stu-notif", d: "M 158 256 L 242 321", kind: "association", accent: "orange" },
  { id: "assoc-stu-appeal", d: "M 158 259 L 242 357", kind: "association", accent: "orange" },

  // Associations: Coordinator -> 4 primary use cases
  { id: "assoc-coord-trips", d: "M 158 462 L 242 413", kind: "association", accent: "sky" },
  { id: "assoc-coord-board", d: "M 158 466 L 242 449", kind: "association", accent: "sky" },
  { id: "assoc-coord-depart", d: "M 158 470 L 242 485", kind: "association", accent: "sky" },
  { id: "assoc-coord-rem", d: "M 158 474 L 242 521", kind: "association", accent: "sky" },

  // Associations: Admin -> 4 primary use cases
  { id: "assoc-admin-loc", d: "M 158 632 L 242 585", kind: "association", accent: "violet" },
  { id: "assoc-admin-appeals", d: "M 158 636 L 242 621", kind: "association", accent: "violet" },
  { id: "assoc-admin-stats", d: "M 158 640 L 242 657", kind: "association", accent: "violet" },
  { id: "assoc-admin-configs", d: "M 158 644 L 242 693", kind: "association", accent: "violet" },

  // <<include>> & <<extend>> relationships (exact from fbsr-diagrams.drawio, zero crossings)
  {
    id: "inc-reg-notify",
    d: "M 506 141 L 920 141",
    kind: "include",
    label: "<<include>>",
    labelX: 724,
    labelY: 141,
    accent: "amber",
  },
  {
    id: "inc-pass-payos",
    d: "M 506 177 L 882 177 L 882 216 L 920 216",
    kind: "include",
    label: "<<include>>",
    labelX: 724,
    labelY: 177,
    accent: "emerald",
  },
  {
    id: "ext-single-book",
    d: "M 618 249 L 512 249",
    kind: "extend",
    label: "<<extend>>",
    labelX: 564,
    labelY: 249,
    accent: "orange",
  },
  {
    id: "inc-single-payos",
    d: "M 840 249 L 882 249 L 882 234 L 920 234",
    kind: "include",
    label: "<<include>>",
    labelX: 882,
    labelY: 256,
    accent: "emerald",
  },
  {
    id: "ext-promote-cancel",
    d: "M 618 289 L 512 289",
    kind: "extend",
    label: "<<extend>>",
    labelX: 564,
    labelY: 289,
    accent: "orange",
  },
  {
    id: "inc-promote-notify",
    d: "M 840 291 L 1160 291 L 1160 144 L 1146 144",
    kind: "include",
    label: "<<include>>",
    labelX: 1034,
    labelY: 291,
    accent: "amber",
  },
  {
    id: "ext-backup-trips",
    d: "M 618 413 L 512 413",
    kind: "extend",
    label: "<<extend>>",
    labelX: 564,
    labelY: 413,
    accent: "sky",
  },
  {
    id: "ext-walkin-board",
    d: "M 618 449 L 512 449",
    kind: "extend",
    label: "<<extend>>",
    labelX: 564,
    labelY: 449,
    accent: "sky",
  },
  {
    id: "ext-noshow-board",
    d: "M 618 495 L 574 495 L 574 458 L 512 458",
    kind: "extend",
    label: "<<extend>>",
    labelX: 576,
    labelY: 508,
    accent: "sky",
  },
  {
    id: "inc-depart-audit",
    d: "M 506 490 L 528 490 L 528 548 L 896 548 L 896 588 L 920 588",
    kind: "include",
    label: "<<include>>",
    labelX: 724,
    labelY: 548,
    accent: "violet",
  },
  {
    id: "inc-loc-audit",
    d: "M 506 585 L 876 585 L 876 600 L 920 600",
    kind: "include",
    label: "<<include>>",
    labelX: 724,
    labelY: 585,
    accent: "violet",
  },
  {
    id: "inc-appeals-audit",
    d: "M 506 621 L 896 621 L 896 612 L 920 612",
    kind: "include",
    label: "<<include>>",
    labelX: 724,
    labelY: 621,
    accent: "violet",
  },
];
