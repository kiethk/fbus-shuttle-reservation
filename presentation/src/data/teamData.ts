export interface TeamMember {
  id: string;
  initials: string;
  fullName: string;
  role: string;
  accentHex: string;
  keywords: [string, string, string];
}

export const TEAM_MEMBERS: TeamMember[] = [
  {
    id: "kiet",
    initials: "KK",
    fullName: "Huỳnh Khắc Kiệt",
    role: "BA · PM · Core Backend",
    accentHex: "#F37021",
    keywords: ["FOR UPDATE theo chặng", "Đa phương thức · PayOS", "Fleet 2D/3D · CI/CD"],
  },
  {
    id: "phuc",
    initials: "HP",
    fullName: "Huỳnh Hữu Phúc",
    role: "Backend Lead · Spring Boot",
    accentHex: "#0284C7",
    keywords: ["Auth OTP · 1 ĐPV/Xe", "Boarding từng trạm k", "Cron & SMTP"],
  },
  {
    id: "tung",
    initials: "MT",
    fullName: "Dương Minh Tùng",
    role: "Backend · Data & QA",
    accentHex: "#16A34A",
    keywords: ["20 Tuyến · 14 Ga Metro", "Search & Admin API", "QA & Prepare Demo"],
  },
  {
    id: "thanh",
    initials: "KT",
    fullName: "Nguyễn Khắc Thành",
    role: "Frontend · Student Experience",
    accentHex: "#D97706",
    keywords: ["Tìm đường & Map 2D", "Đặt chặng & Ví QR", "Vé của tôi & Appeal"],
  },
  {
    id: "ky",
    initials: "CK",
    fullName: "Nguyễn Hà Cao Kỳ",
    role: "Frontend · Coordinator & Admin",
    accentHex: "#7C3AED",
    keywords: ["5 Tab /admin · Trip CRUD", "Quét QR & Thu tiền", "Live Fleet 2D/3D"],
  },
];
