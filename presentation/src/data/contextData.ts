export type AccentTone = "orange" | "cyan" | "emerald" | "violet";

export interface TelemetryStat {
  id: string;
  value: string;
  label: string;
  accent: AccentTone;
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
  eyebrow: "FPT UNIVERSITY · FINAL DEFENSE · DT-01",
  brandPrefix: "F-BUS",
  brandSuffix: "Shuttle Reservation",
  tagline: "Đặt chỗ 0 Overbooking · Hàng chờ FIFO · Điểm danh QR thời gian thực",
  primaryCta: "Xem kiến trúc",
  secondaryCta: "Live Demo",
} as const;

export const TELEMETRY_STATS: TelemetryStat[] = [
  { id: "overbooking", value: "0", label: "Overbooking (FOR UPDATE)", accent: "orange" },
  { id: "states", value: "7", label: "Trạng thái Vé & QR", accent: "cyan" },
  { id: "roles", value: "3", label: "Vai trò phân quyền RBAC", accent: "violet" },
  { id: "team", value: "5", label: "Thành viên · 4 ngày Sprint", accent: "emerald" },
];

export const ROLE_ACTORS: RoleActor[] = [
  {
    id: "student",
    code: "STUDENT",
    title: "Sinh viên",
    accent: "orange",
    iconKey: "graduation-cap",
    keywords: ["OTP 1 MSSV ↔ 1 Email", "Thẻ / Vé lẻ PayOS & Ví", "Đặt chỗ · Hủy · QR"],
    boundary: "Khóa online 7 ngày khi đủ 3 Strike",
  },
  {
    id: "coordinator",
    code: "COORDINATOR",
    title: "Điều phối viên",
    accent: "cyan",
    iconKey: "radio-tower",
    keywords: ["Mở / Sửa / Hủy chuyến", "Quét QR · Vớt Walk-in", "Chốt xuất bến DEPARTED"],
    boundary: "Không hủy lẻ vé SV · Không gỡ Strike",
  },
  {
    id: "admin",
    code: "ADMIN",
    title: "Quản trị viên",
    accent: "violet",
    iconKey: "shield-check",
    keywords: ["Địa điểm & Tài khoản ĐPV", "Đối soát PayOS · Audit Log", "Duyệt đơn mở khóa Strike"],
    boundary: "Không can thiệp điểm danh tại bến",
  },
];

export const IN_SCOPE_CHIPS: string[] = [
  "Auth OTP & JWT RBAC",
  "Thẻ Tuần/Tháng · Vé lẻ · Ví PayOS",
  "Đặt chỗ FOR UPDATE & FIFO",
  "Cut-off T-60p / T-30p / T-15p",
  "3-Strike & Khiếu nại",
  "QR Boarding & DEPARTED",
  "Audit Log & Concurrency Test",
];

export const OUT_OF_SCOPE_CHIPS: string[] = [
  "GPS realtime / Map SDK",
  "Đón nhiều chặng biến thiên",
  "Hoàn tiền ra ngân hàng ngoài",
  "Chọn số ghế vật lý (1A, 1B)",
];
