export type DemoEnvId = "production" | "localhost";

export interface DemoEnvironment {
  id: DemoEnvId;
  label: string;
  badge: string;
  description: string;
  appUrl: string;
  loginUrl: string;
  healthUrl: string;
  frontendHost: string;
  backendHost: string;
  coldStartHint: string;
}

export type DemoAccountCategory = "admin" | "coordinator" | "student";

export interface DemoAccount {
  id: string;
  roleLabel: string;
  category: DemoAccountCategory;
  statusTag: string;
  email: string;
  password: string;
  mssv: string | null;
  scenarioHint: string;
  accentHex: string;
  iconKey: "shield" | "qr" | "check" | "clock" | "alert" | "lock";
}

export interface DemoCueStep {
  step: string;
  title: string;
  accountHint: string;
  detail: string;
  accentHex: string;
}

export const DEMO_ENVIRONMENTS: Record<DemoEnvId, DemoEnvironment> = {
  production: {
    id: "production",
    label: "Production",
    badge: "Vercel + Render",
    description:
      "Môi trường deploy thực tế HTTPS · PayOS Webhook & Camera QR điện thoại hoạt động đầy đủ.",
    appUrl: "https://fbus-shuttle-reservation.vercel.app",
    loginUrl: "https://fbus-shuttle-reservation.vercel.app/login",
    healthUrl: "https://fbus-shuttle-reservation.onrender.com/api/health",
    frontendHost: "fbus-shuttle-reservation.vercel.app",
    backendHost: "fbus-shuttle-reservation.onrender.com",
    coldStartHint:
      "Render Free Tier có thể ngủ sau 15 phút không truy cập — bấm \"Đánh thức Server\" trước khi mở demo khoảng 15–20 giây.",
  },
  localhost: {
    id: "localhost",
    label: "Localhost",
    badge: "Local Machine",
    description:
      "Môi trường chạy trực tiếp trên máy trình chiếu · Độ trễ cực thấp, không phụ thuộc mạng hội trường.",
    appUrl: "http://localhost:3000",
    loginUrl: "http://localhost:3000/login",
    healthUrl: "http://localhost:8080/api/health",
    frontendHost: "localhost:3000",
    backendHost: "localhost:8080",
    coldStartHint:
      "Đảm bảo Backend (Spring Boot :8080) và Frontend (Next.js :3000) đã khởi động trên máy trình chiếu.",
  },
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    id: "admin",
    roleLabel: "Admin",
    category: "admin",
    statusTag: "Quản trị hệ thống",
    email: "admin@fpt.edu.vn",
    password: "Admin@123",
    mssv: null,
    scenarioHint:
      "Vào /admin duyệt đơn mở khóa Strike, đối soát PayOS, quản lý điểm đón & xem Audit Log.",
    accentHex: "#A78BFA",
    iconKey: "shield",
  },
  {
    id: "coordinator",
    roleLabel: "Điều phối viên",
    category: "coordinator",
    statusTag: "Quản lý chuyến & QR Boarding",
    email: "demo.coordinator01@fpt.edu.vn",
    password: "Demo@123",
    mssv: null,
    scenarioHint:
      "Tạo/sửa chuyến, mở Boarding, quét QR sinh viên, vớt Waitlist/Walk-in & chốt DEPARTED.",
    accentHex: "#38BDF8",
    iconKey: "qr",
  },
  {
    id: "student-active",
    roleLabel: "Sinh viên",
    category: "student",
    statusTag: "Thẻ còn hạn",
    email: "demo.student01@fpt.edu.vn",
    password: "Demo@123",
    mssv: "DM000001",
    scenarioHint:
      "Đặt chỗ Atomic nhận mã QR FBUS-XXXX & thử hủy vé để kích hoạt đôn hàng chờ FIFO #1.",
    accentHex: "#22C55E",
    iconKey: "check",
  },
  {
    id: "student-expired",
    roleLabel: "Sinh viên",
    category: "student",
    statusTag: "Thẻ hết hạn",
    email: "demo.student11@fpt.edu.vn",
    password: "Demo@123",
    mssv: "DM000011",
    scenarioHint:
      "Demo chặn đặt chỗ miễn phí khi hết hạn thẻ, mua Thẻ Tuần/Tháng PayOS QR hoặc Vé lẻ 7k.",
    accentHex: "#F37021",
    iconKey: "clock",
  },
  {
    id: "student-strikes",
    roleLabel: "Sinh viên",
    category: "student",
    statusTag: "2 Strike",
    email: "demo.student29@fpt.edu.vn",
    password: "Demo@123",
    mssv: "DM000029",
    scenarioHint:
      "Hủy trễ sau mốc T-30p hoặc No-show để kích hoạt Strike thứ 3 & tự động khóa 7 ngày.",
    accentHex: "#F59E0B",
    iconKey: "alert",
  },
  {
    id: "student-locked",
    roleLabel: "Sinh viên",
    category: "student",
    statusTag: "Đang bị khóa",
    email: "demo.student30@fpt.edu.vn",
    password: "Demo@123",
    mssv: "DM000030",
    scenarioHint:
      "Hiển thị banner khóa 7 ngày & gửi đơn khiếu nại mở khóa (Appeal) để Admin phê duyệt.",
    accentHex: "#F43F5E",
    iconKey: "lock",
  },
];

export const DEMO_CUE_STEPS: DemoCueStep[] = [
  {
    step: "01",
    title: "Sinh viên Đặt chỗ & PayOS",
    accountHint: "student01 / student11",
    detail:
      "Gia hạn thẻ PayOS QR hoặc đặt ghế cuối bằng khóa FOR UPDATE để xuất vé QR FBUS-XXXX.",
    accentHex: "#F37021",
  },
  {
    step: "02",
    title: "Hủy vé & Tự động đôn FIFO",
    accountHint: "student01 / student29",
    detail:
      "Hủy vé trước giờ Boarding → tự đôn hạng #1 lên CONFIRMED, hoàn Ví nội bộ & kiểm tra mốc T-30p.",
    accentHex: "#38BDF8",
  },
  {
    step: "03",
    title: "ĐPV Quét QR & Xuất bến",
    accountHint: "coordinator01",
    detail:
      "Mở Boarding, quét camera QR chống sai chuyến, vớt khách Waitlist/Walk-in & chốt DEPARTED.",
    accentHex: "#22C55E",
  },
  {
    step: "04",
    title: "Admin Mở khóa & Audit Log",
    accountHint: "admin@fpt.edu.vn",
    detail:
      "Duyệt đơn mở khóa cho student30 (reset 0 Strike), đối soát PayOS & truy vết Audit Log.",
    accentHex: "#A78BFA",
  },
];
