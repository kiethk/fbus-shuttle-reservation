import type { AuthUser } from "@/lib/api";
import type {
  CoordinatorTrip,
  LocationItem,
  RosterResponse,
} from "@/types/coordinator";
import type {
  AdminAppealRow,
  AdminStatsResponse,
  AuditLogRow,
  StrikeUserRow,
  SystemConfigMap,
  TransactionRow,
} from "@/types/admin";

export type {
  CoordinatorTrip,
  LocationItem,
  RosterPassenger,
  RosterResponse,
  WaitlistPassenger,
} from "@/types/coordinator";
export type { SystemConfigMap } from "@/types/admin";

export function isBackendOfflineError(err: unknown): boolean {
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /failed to fetch|networkerror|load failed|fetch failed|econnrefused/i.test(msg);
}

export const DEMO_COORDINATOR_USER: AuthUser = {
  id: "demo-coord-1",
  studentId: null,
  email: "dpv1@fpt.edu.vn",
  fullName: "Trần Minh Hoàng",
  role: "COORDINATOR",
  strikeCount: 0,
  lockedUntil: null,
  active: true,
};

export const DEMO_ADMIN_USER: AuthUser = {
  id: "demo-admin-1",
  studentId: null,
  email: "admin@fpt.edu.vn",
  fullName: "Quản trị viên F-BUS",
  role: "ADMIN",
  strikeCount: 0,
  lockedUntil: null,
  active: true,
};

export const DEFAULT_SYSTEM_CONFIGS: SystemConfigMap = {
  pass_price: "50000",
  pass_duration_days: "30",
  weekly_pass_price: "15000",
  weekly_pass_duration_days: "7",
  single_trip_price: "7000",
  single_trip_window_hours: "48",
  pending_payment_mins: "10",
  cutoff_warn_mins: "60",
  cutoff_cancel_mins: "30",
  boarding_open_mins: "15",
  max_strikes: "3",
  lock_duration_days: "7",
  max_cancel_per_trip: "2",
  overlap_window_mins: "60",
  backup_trigger_waitlist_count: "10",
};

export const DEMO_LOCATIONS: LocationItem[] = [
  {
    id: "loc-ktx-a",
    name: "KTX Khu A ĐHQG",
    kind: "PICKUP_POINT",
    addressNote: "Cổng chính KTX đối diện nhà bảo vệ",
    mapsUrl: "https://maps.google.com/?q=KTX+Khu+A+DHQG+Thu+Duc",
    active: true,
  },
  {
    id: "loc-ktx-b",
    name: "KTX Khu B ĐHQG",
    kind: "PICKUP_POINT",
    addressNote: "Trạm xe buýt cổng B2 đường Tô Vĩnh Diện",
    mapsUrl: "https://maps.google.com/?q=KTX+Khu+B+DHQG+Thu+Duc",
    active: true,
  },
  {
    id: "loc-thu-duc",
    name: "Ngã tư Thủ Đức",
    kind: "PICKUP_POINT",
    addressNote: "Cây xăng Petrolimex Quận 9 hướng Khu CNC",
    mapsUrl: "https://maps.google.com/?q=Nga+tu+Thu+Duc",
    active: true,
  },
  {
    id: "loc-vinhomes",
    name: "Vinhomes Grand Park",
    kind: "PICKUP_POINT",
    addressNote: "Cổng S5 Origami đường Nguyễn Xiển",
    mapsUrl: "https://maps.google.com/?q=Vinhomes+Grand+Park",
    active: true,
  },
  {
    id: "loc-fptu",
    name: "FPTU Trống Đồng",
    kind: "CAMPUS",
    addressNote: "Sảnh Trống Đồng, ĐH FPT TP.HCM, Khu CNC",
    mapsUrl: "https://maps.google.com/?q=FPT+University+HCMC",
    active: true,
  },
];

function isoTodayAt(hour: number, minute: number): string {
  const now = new Date();
  const vnDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${vnDate}T${hh}:${mm}:00+07:00`;
}

export function createDemoTrips(): CoordinatorTrip[] {
  return [
    {
      id: "demo-trip-0700",
      origin: {
        id: "loc-ktx-a",
        name: "KTX Khu A ĐHQG",
        addressNote: "Cổng chính KTX đối diện nhà bảo vệ",
      },
      destination: { id: "loc-fptu", name: "FPTU Trống Đồng" },
      departureTime: isoTodayAt(7, 0),
      capacity: 30,
      confirmedCount: 29,
      boardedCount: 26,
      availableSeats: 1,
      waitlistCount: 3,
      status: "OPEN",
      boardingOpenedAt: isoTodayAt(6, 45),
      vehicleCode: "51B-294.18",
    },
    {
      id: "demo-trip-0730",
      origin: {
        id: "loc-ktx-a",
        name: "KTX Khu A ĐHQG",
        addressNote: "Trạm đón xe buýt KTX Khu A",
      },
      destination: { id: "loc-fptu", name: "FPTU Trống Đồng" },
      departureTime: isoTodayAt(7, 30),
      capacity: 30,
      confirmedCount: 30,
      boardedCount: 0,
      availableSeats: 0,
      waitlistCount: 3,
      status: "OPEN",
      boardingOpenedAt: null,
      vehicleCode: "51B-301.88",
    },
    {
      id: "demo-trip-0830",
      origin: {
        id: "loc-thu-duc",
        name: "Ngã tư Thủ Đức",
        addressNote: "Cây xăng Petrolimex Quận 9",
      },
      destination: { id: "loc-fptu", name: "FPTU Trống Đồng" },
      departureTime: isoTodayAt(8, 30),
      capacity: 30,
      confirmedCount: 24,
      boardedCount: 0,
      availableSeats: 6,
      waitlistCount: 0,
      status: "OPEN",
      boardingOpenedAt: null,
      vehicleCode: "51B-188.52",
    },
    {
      id: "demo-trip-0630",
      origin: {
        id: "loc-ktx-b",
        name: "KTX Khu B ĐHQG",
        addressNote: "Trạm xe buýt cổng B2",
      },
      destination: { id: "loc-fptu", name: "FPTU Trống Đồng" },
      departureTime: isoTodayAt(6, 30),
      capacity: 30,
      confirmedCount: 29,
      boardedCount: 29,
      availableSeats: 1,
      waitlistCount: 0,
      status: "DEPARTED",
      boardingOpenedAt: isoTodayAt(6, 15),
      vehicleCode: "51B-209.44",
    },
  ];
}

export function createDemoRoster(tripId: string): RosterResponse {
  const trips = createDemoTrips();
  const matched = trips.find((t) => t.id === tripId) ?? trips[0];
  return {
    trip: {
      id: matched.id,
      departureTime: matched.departureTime,
      origin: matched.origin.name,
      destination: matched.destination.name,
      capacity: matched.capacity,
      status: matched.status,
      boardingOpenedAt: matched.boardingOpenedAt ?? isoTodayAt(6, 45),
    },
    stats: {
      confirmedCount: 29,
      boardedCount: 26,
      noShowCount: 1,
      waitlistCount: 3,
      availableSeats: 1,
    },
    confirmed: [
      {
        id: "res-1",
        studentId: "SE180001",
        fullName: "Nguyễn Văn An",
        ticketCode: "FBUS-8421",
        status: "BOARDED",
        entryType: "BOOKED",
        boardedAt: isoTodayAt(6, 47),
      },
      {
        id: "res-2",
        studentId: "SE180002",
        fullName: "Trần Gia Bảo",
        ticketCode: "FBUS-7532",
        status: "CONFIRMED",
        entryType: "BOOKED",
        boardedAt: null,
      },
      {
        id: "res-3",
        studentId: "SE180015",
        fullName: "Lê Thị Minh Châu",
        ticketCode: "FBUS-6201",
        status: "NO_SHOW",
        entryType: "BOOKED",
        noShowAt: isoTodayAt(6, 55),
      },
      {
        id: "res-4",
        studentId: "SE180200",
        fullName: "Phạm Quốc Huy",
        ticketCode: "FBUS-9918",
        status: "BOARDED",
        entryType: "WALK_IN",
        boardedAt: isoTodayAt(6, 52),
      },
    ],
    waitlist: [
      {
        id: "wl-1",
        studentId: "SE180099",
        fullName: "Đỗ Thanh Bình",
        ticketCode: "FBUS-9104",
        status: "WAITLISTED",
        position: 1,
      },
      {
        id: "wl-2",
        studentId: "SE180105",
        fullName: "Võ Hoàng Nam",
        ticketCode: "FBUS-9110",
        status: "WAITLISTED",
        position: 2,
      },
      {
        id: "wl-3",
        studentId: "SE180112",
        fullName: "Ngô Khánh Linh",
        ticketCode: "FBUS-9118",
        status: "WAITLISTED",
        position: 3,
      },
    ],
  };
}

export type DemoTripStatRow = AdminStatsResponse["tripStats"][number];
export type DemoAdminStats = AdminStatsResponse;
export type DemoAdminAppealRow = AdminAppealRow;
export type DemoTransactionRow = TransactionRow;
export type DemoAuditLogRow = AuditLogRow;

export const DEMO_ADMIN_STATS: AdminStatsResponse = {
  totalRevenuePaid: 14500000,
  activePassesCount: 278,
  lockedUsersCount: 5,
  pendingAppealsCount: 3,
  tripStats: [
    {
      tripId: "demo-trip-0700",
      origin: "KTX Khu A ĐHQG",
      destination: "FPTU Trống Đồng",
      departureTime: isoTodayAt(7, 0),
      capacity: 30,
      boardedCount: 26,
      noShowCount: 1,
      fillRatePercent: 86.7,
    },
    {
      tripId: "demo-trip-0730",
      origin: "KTX Khu A ĐHQG",
      destination: "FPTU Trống Đồng",
      departureTime: isoTodayAt(7, 30),
      capacity: 30,
      boardedCount: 29,
      noShowCount: 0,
      fillRatePercent: 96.7,
    },
    {
      tripId: "demo-trip-0830",
      origin: "Ngã tư Thủ Đức",
      destination: "FPTU Trống Đồng",
      departureTime: isoTodayAt(8, 30),
      capacity: 30,
      boardedCount: 25,
      noShowCount: 1,
      fillRatePercent: 83.3,
    },
    {
      tripId: "demo-trip-0630",
      origin: "KTX Khu B ĐHQG",
      destination: "FPTU Trống Đồng",
      departureTime: isoTodayAt(6, 30),
      capacity: 30,
      boardedCount: 27,
      noShowCount: 1,
      fillRatePercent: 90.0,
    },
  ],
};

export const DEMO_ADMIN_APPEALS: DemoAdminAppealRow[] = [
  {
    id: "appeal-1",
    studentId: "SE180045",
    fullName: "Nguyễn Minh Khang",
    email: "khangnmse180045@fpt.edu.vn",
    reason:
      "Em bị sốt xuất huyết phải nhập viện đột xuất nên không kịp hủy chuyến 07:00 trước 30 phút.",
    status: "PENDING",
    adminNote: null,
    reviewedAt: null,
    createdAt: isoTodayAt(8, 15),
  },
  {
    id: "appeal-2",
    studentId: "SE180128",
    fullName: "Lê Hoàng Phúc",
    email: "phuclhse180128@fpt.edu.vn",
    reason: "Mưa lớn ngập ngã tư Thủ Đức không ra kịp trạm đón.",
    status: "PENDING",
    adminNote: null,
    reviewedAt: null,
    createdAt: isoTodayAt(9, 5),
  },
  {
    id: "appeal-3",
    studentId: "SE180214",
    fullName: "Trần Thảo Vy",
    email: "vyttse180214@fpt.edu.vn",
    reason: "Nhầm lịch thi cuối kỳ trùng giờ xe chạy.",
    status: "PENDING",
    adminNote: null,
    reviewedAt: null,
    createdAt: isoTodayAt(10, 20),
  },
];

export const DEMO_ADMIN_COORDINATORS: AuthUser[] = [
  DEMO_COORDINATOR_USER,
  {
    id: "demo-coord-2",
    studentId: null,
    email: "dpv2@fpt.edu.vn",
    fullName: "Phạm Thị Lan",
    role: "COORDINATOR",
    strikeCount: 0,
    lockedUntil: null,
    active: true,
  },
];

export const DEMO_ADMIN_TRANSACTIONS: DemoTransactionRow[] = [
  {
    id: "tx-1",
    orderCode: 1764582101,
    amount: 50000,
    status: "PAID",
    studentId: "SE180001",
    fullName: "Nguyễn Văn An",
    paidAt: isoTodayAt(7, 45),
    createdAt: isoTodayAt(7, 44),
  },
  {
    id: "tx-2",
    orderCode: 1764582098,
    amount: 50000,
    status: "PENDING",
    studentId: "SE180022",
    fullName: "Võ Minh Tuấn",
    paidAt: null,
    createdAt: isoTodayAt(8, 12),
  },
  {
    id: "tx-3",
    orderCode: 1764581900,
    amount: 50000,
    status: "CANCELLED",
    studentId: "SE180019",
    fullName: "Đặng Ngọc Ánh",
    paidAt: null,
    createdAt: isoTodayAt(6, 50),
  },
];

export const DEMO_ADMIN_AUDIT_LOGS: DemoAuditLogRow[] = [
  {
    id: "audit-1",
    actorEmail: "dpv1@fpt.edu.vn",
    entityType: "trip",
    entityId: "demo-trip-0730",
    action: "UPDATE",
    reason: "Đổi xe 35 chỗ do lượng sinh viên chờ cao",
    oldData: { capacity: 30 },
    newData: { capacity: 35 },
    createdAt: isoTodayAt(7, 10),
  },
  {
    id: "audit-2",
    actorEmail: "admin@fpt.edu.vn",
    entityType: "location",
    entityId: "loc-vinhomes",
    action: "CREATE",
    reason: "Thêm điểm đón Vinhomes Grand Park",
    oldData: null,
    newData: { name: "Vinhomes Grand Park" },
    createdAt: isoTodayAt(6, 30),
  },
];

export const DEMO_ADMIN_STRIKES: StrikeUserRow[] = [
  {
    id: "strike-user-1",
    studentId: "DM000030",
    fullName: "Demo Student 30",
    email: "demo.student30@fpt.edu.vn",
    strikeCount: 0,
    lockedUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "strike-user-2",
    studentId: "DM000029",
    fullName: "Demo Student 29",
    email: "demo.student29@fpt.edu.vn",
    strikeCount: 2,
    lockedUntil: null,
  },
];
