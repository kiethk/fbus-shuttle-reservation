import type { BadgeStatus } from "@/types/student";

export type { BadgeStatus };

const STATUS_CONFIG: Record<BadgeStatus, { label: string; className: string }> = {
  CONFIRMED: {
    label: "Đã có chỗ",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  BOARDED: {
    label: "Đã lên xe",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  COMPLETED: {
    label: "Đã hoàn thành",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  BOARDING: {
    label: "Đang điểm danh",
    className: "border-amber-300 bg-amber-50 text-amber-800",
  },
  IN_TRANSIT: {
    label: "Xe đang chạy",
    className: "border-sky-200 bg-sky-50 text-sky-700",
  },
  OPEN: {
    label: "Mở đăng ký",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  PAID: {
    label: "Đã thanh toán",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  APPROVED: {
    label: "Đã duyệt",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  WAITLISTED: {
    label: "Hàng chờ",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  PENDING_PAYMENT: {
    label: "Chờ thanh toán",
    className: "border-amber-300 bg-amber-50 text-amber-800",
  },
  PENDING: {
    label: "Đang chờ duyệt",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  NO_SHOW: {
    label: "Vắng mặt",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
  REJECTED: {
    label: "Từ chối",
    className: "border-rose-200 bg-rose-50 text-rose-700",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  EXPIRED: {
    label: "Hết hạn",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
  DEPARTED: {
    label: "Đã xuất bến",
    className: "border-slate-200 bg-slate-100 text-slate-600",
  },
};

export function getStatusLabel(
  status: BadgeStatus,
  waitlistPosition?: number | null,
): string {
  const cfg = STATUS_CONFIG[status];
  const base = cfg?.label ?? status;
  return status === "WAITLISTED" && waitlistPosition != null
    ? `${base} #${waitlistPosition}`
    : base;
}

export function StatusBadge({
  status,
  waitlistPosition,
  className = "",
}: {
  status: BadgeStatus;
  waitlistPosition?: number | null;
  className?: string;
}) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    className: "border-slate-200 bg-slate-100 text-slate-600",
  };
  const label = getStatusLabel(status, waitlistPosition);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-[family-name:var(--font-ui)] text-xs font-semibold ${cfg.className} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
      {label}
    </span>
  );
}
