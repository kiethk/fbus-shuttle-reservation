export type AdminTab =
  | "stats"
  | "live-map"
  | "locations"
  | "coordinators"
  | "transactions"
  | "appeals"
  | "audit-logs"
  | "configs";

export interface TripStatRow {
  tripId: string;
  origin: string;
  destination: string;
  departureTime: string;
  capacity: number;
  boardedCount: number;
  noShowCount: number;
  fillRatePercent: number;
}

export interface AdminStatsResponse {
  totalRevenuePaid: number;
  activePassesCount: number;
  lockedUsersCount: number;
  pendingAppealsCount: number;
  tripStats: TripStatRow[];
}

export interface AdminAppealRow {
  id: string;
  studentId: string | null;
  fullName: string;
  email: string;
  reason: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  adminNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface StrikeUserRow {
  id: string;
  studentId: string | null;
  fullName: string;
  email: string;
  strikeCount: number;
  lockedUntil: string | null;
}

export interface TransactionRow {
  id: string;
  orderCode: number;
  amount: number;
  status: "PENDING" | "PAID" | "CANCELLED";
  studentId: string | null;
  fullName: string;
  paidAt: string | null;
  createdAt: string;
}

export interface AuditLogRow {
  id: string;
  actorEmail: string;
  entityType: string;
  entityId: string;
  action: string;
  reason: string | null;
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
  createdAt: string;
}

export interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
}

export type SystemConfigMap = Record<string, string>;

export interface ConfigLabelMeta {
  key: string;
  label: string;
  unit: string;
}

export const ADMIN_CONFIG_LABELS: ConfigLabelMeta[] = [
  { key: "pass_price", label: "Giá thẻ tháng", unit: "VNĐ" },
  { key: "pass_duration_days", label: "Thời hạn thẻ tháng", unit: "ngày" },
  { key: "weekly_pass_price", label: "Giá thẻ tuần", unit: "VNĐ" },
  { key: "weekly_pass_duration_days", label: "Thời hạn thẻ tuần", unit: "ngày" },
  { key: "single_trip_price", label: "Giá vé lượt lẻ", unit: "VNĐ" },
  { key: "single_trip_window_hours", label: "Cửa sổ đặt vé lẻ", unit: "giờ" },
  { key: "pending_payment_mins", label: "Giữ chỗ thanh toán vé lẻ", unit: "phút" },
  { key: "cutoff_warn_mins", label: "Cảnh báo Waitlist", unit: "phút (T-)" },
  { key: "cutoff_cancel_mins", label: "Hạn hủy miễn phạt", unit: "phút (T-)" },
  { key: "boarding_open_mins", label: "Mở Boarding tự động", unit: "phút (T-)" },
  { key: "max_strikes", label: "Ngưỡng khóa Strike", unit: "lần" },
  { key: "lock_duration_days", label: "Thời gian khóa đặt chỗ", unit: "ngày" },
  { key: "max_cancel_per_trip", label: "Giới hạn hủy / chuyến", unit: "lần" },
  { key: "overlap_window_mins", label: "Khoảng chống trùng giờ", unit: "phút" },
  { key: "backup_trigger_waitlist_count", label: "Ngưỡng hàng chờ mở xe dự phòng", unit: "SV" },
];
