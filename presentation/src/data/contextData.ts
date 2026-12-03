export type AccentTone = "orange" | "cyan" | "emerald" | "violet";

export type FeatureCardIconKey = "compass" | "ticket-check" | "map-pin" | "qr-code";

export interface FeatureValueCard {
  id: string;
  title: string;
  subtitle: string;
  accent: AccentTone;
  iconKey: FeatureCardIconKey;
}

export type RoleIconKey = "graduation-cap" | "radio-tower" | "shield-check";

export interface RoleActor {
  id: "student" | "coordinator" | "admin";
  code: "STUDENT" | "COORDINATOR" | "ADMIN";
  title: string;
  accent: AccentTone;
  iconKey: RoleIconKey;
  keywords: [string, string, string];
  boundary: string;
}

export const HERO_CONTENT = {
  eyebrow: "FPT UNIVERSITY · FINAL PROJECT DEFENSE",
  brandPrefix: "F-BUS",
  brandSuffix: "Shuttle Reservation",
  tagline: "20 tuyến đa trạm · 14 ga Metro · Giữ chỗ theo chặng & Đội xe 2D/3D",
  primaryCta: "Xem kiến trúc",
  secondaryCta: "Live Demo",
} as const;

export const FEATURE_VALUE_CARDS: FeatureValueCard[] = [
  {
    id: "routing",
    title: "Tìm đường",
    subtitle: "Nhanh nhất · Rẻ nhất · Metro",
    accent: "orange",
    iconKey: "compass",
  },
  {
    id: "booking",
    title: "Giữ chỗ chuẩn",
    subtitle: "Theo chặng · Tự đôn hàng chờ",
    accent: "cyan",
    iconKey: "ticket-check",
  },
  {
    id: "tracking",
    title: "Theo dõi xe",
    subtitle: "Bản đồ 2D/3D · Vị trí & giờ tới",
    accent: "violet",
    iconKey: "map-pin",
  },
  {
    id: "boarding",
    title: "Lên xe mượt",
    subtitle: "Quét QR · Ví · Tiền mặt tại bến",
    accent: "emerald",
    iconKey: "qr-code",
  },
];

export const ROLE_ACTORS: RoleActor[] = [
  {
    id: "student",
    code: "STUDENT",
    title: "Sinh viên",
    accent: "orange",
    iconKey: "graduation-cap",
    keywords: ["Tìm đường & Metro", "Đặt chặng · Ví & Thẻ", "Theo dõi xe · Vé QR"],
    boundary: "Khóa 7 ngày khi đủ 3 lần vi phạm",
  },
  {
    id: "coordinator",
    code: "COORDINATOR",
    title: "Điều phối viên",
    accent: "cyan",
    iconKey: "radio-tower",
    keywords: ["Phụ trách 1 xe (1 ĐPV/Xe)", "Chốt trạm & Rời bến", "Quét QR · Thu tiền tại xe"],
    boundary: "Chỉ thao tác trên xe được phân công",
  },
  {
    id: "admin",
    code: "ADMIN",
    title: "Quản trị viên",
    accent: "violet",
    iconKey: "shield-check",
    keywords: ["20 Tuyến · 20 Xe · Phân ĐPV", "Đội xe 2D/3D · Audit Log", "Duyệt mở khóa · Chuẩn bị Demo"],
    boundary: "Không can thiệp điểm danh tại bến",
  },
];

export const IN_SCOPE_CHIPS: string[] = [
  "20 Tuyến đa trạm + 14 Ga Metro",
  "Gợi ý lộ trình Nhanh / Rẻ nhất",
  "Đặt chỗ & Hàng chờ theo chặng",
  "Thẻ Tuần/Tháng & Ví QR",
  "Đội xe 20 chiếc (1 ĐPV = 1 Xe)",
  "Bản đồ 2D/3D & Vị trí xe",
  "Điểm danh QR 2 bước tại trạm",
  "Admin 5 tab & Audit Log",
];

export const OUT_OF_SCOPE_CHIPS: string[] = [
  "Giữ chỗ ảo chưa thanh toán",
  "Hoàn tiền ra ngân hàng ngoài",
  "Chọn số ghế vật lý (1A, 1B)",
  "Chuyển nhượng vé giữa SV",
];
