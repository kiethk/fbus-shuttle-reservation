export type AdminTab =
  | "overview"
  | "trips"
  | "coordinators"
  | "finance"
  | "governance"
  | "notifications";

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
  { key: "single_trip_window_hours", label: "Cửa sổ mở đặt vé lẻ", unit: "giờ" },
  { key: "pending_payment_mins", label: "Thời gian giữ chỗ chờ chuyển khoản", unit: "phút" },
  { key: "cutoff_warn_mins", label: "Nhắc lịch hàng chờ trước giờ chạy", unit: "phút" },
  { key: "cutoff_cancel_mins", label: "Hạn hủy vé miễn phạt trước giờ chạy", unit: "phút" },
  { key: "boarding_open_mins", label: "Mở điểm danh trước giờ chạy", unit: "phút" },
  { key: "boarding_close_after_mins", label: "Đóng điểm danh sau giờ chạy", unit: "phút" },
  { key: "max_strikes", label: "Số lần vi phạm tối đa trước khi khóa", unit: "lần" },
  { key: "lock_duration_days", label: "Thời gian khóa đặt chỗ", unit: "ngày" },
  { key: "max_cancel_per_trip", label: "Giới hạn hủy trên cùng chuyến", unit: "lần" },
  { key: "overlap_window_mins", label: "Khoảng cách chống đặt trùng giờ", unit: "phút" },
  { key: "backup_trigger_waitlist_count", label: "Ngưỡng hàng chờ mở xe tăng cường", unit: "SV" },
];
