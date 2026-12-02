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
    keywords: ["FOR UPDATE & FIFO", "PayOS Webhook", "CI/CD · Infra"],
  },
  {
    id: "phuc",
    initials: "HP",
    fullName: "Huỳnh Hữu Phúc",
    role: "Backend Lead · Spring Boot",
    accentHex: "#0284C7",
    keywords: ["Auth OTP & JWT", "QR Boarding API", "Cron & SMTP"],
  },
  {
    id: "tung",
    initials: "MT",
    fullName: "Dương Minh Tùng",
    role: "Backend · Data & QA",
    accentHex: "#16A34A",
    keywords: ["Flyway Seed Data", "Search & Admin API", "QA Integrity"],
  },
  {
    id: "thanh",
    initials: "KT",
    fullName: "Nguyễn Khắc Thành",
    role: "Frontend · Student Experience",
    accentHex: "#D97706",
    keywords: ["Booking & QR Pass", "PayOS Checkout UI", "Strike Appeal UI"],
  },
  {
    id: "ky",
    initials: "CK",
    fullName: "Nguyễn Hà Cao Kỳ",
    role: "Frontend · Coordinator & Admin",
    accentHex: "#7C3AED",
    keywords: ["Trip Management", "Camera QR Scanner", "Admin Portal"],
  },
];
