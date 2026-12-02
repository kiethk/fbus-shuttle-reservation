"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Gavel,
  History,
  Hourglass,
  LayoutDashboard,
  MapPin,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/OpsShell";
import { LiveFleetPanel } from "@/components/ops/LiveFleetPanel";
import { apiFetch, AuthUser } from "@/lib/api";
import { formatDateTimeVN, formatVnd } from "@/lib/format";
import {
  DEFAULT_SYSTEM_CONFIGS,
  DEMO_ADMIN_APPEALS,
  DEMO_ADMIN_AUDIT_LOGS,
  DEMO_ADMIN_COORDINATORS,
  DEMO_ADMIN_STATS,
  DEMO_ADMIN_TRANSACTIONS,
  DEMO_ADMIN_USER,
  DEMO_LOCATIONS,
  isBackendOfflineError,
  LocationItem,
  SystemConfigMap,
} from "@/lib/opsMockData";

type AdminTab =
  | "stats"
  | "live-map"
  | "locations"
  | "coordinators"
  | "transactions"
  | "appeals"
  | "audit-logs"
  | "configs";

interface TripStatRow {
  tripId: string;
  origin: string;
  destination: string;
  departureTime: string;
  capacity: number;
  boardedCount: number;
  noShowCount: number;
  fillRatePercent: number;
}

interface AdminStatsResponse {
  totalRevenuePaid: number;
  activePassesCount: number;
  lockedUsersCount: number;
  pendingAppealsCount: number;
  tripStats: TripStatRow[];
}

interface AdminAppealRow {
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

interface TransactionRow {
  id: string;
  orderCode: number;
  amount: number;
  status: "PENDING" | "PAID" | "CANCELLED";
  studentId: string | null;
  fullName: string;
  paidAt: string | null;
  createdAt: string;
}

interface AuditLogRow {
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

interface PagedResponse<T> {
  items: T[];
  total: number;
  page: number;
}

const CONFIG_LABELS: Array<{ key: string; label: string; unit: string }> = [
  { key: "pass_price", label: "Giá thẻ tháng", unit: "VNĐ" },
  { key: "weekly_pass_price", label: "Giá thẻ tuần", unit: "VNĐ" },
  { key: "single_trip_price", label: "Giá vé lượt lẻ", unit: "VNĐ" },
  { key: "pass_duration_days", label: "Thời hạn thẻ tháng", unit: "ngày" },
  { key: "cutoff_warn_mins", label: "Cảnh báo Waitlist", unit: "phút (T-)" },
  { key: "cutoff_cancel_mins", label: "Hạn hủy miễn phạt", unit: "phút (T-)" },
  { key: "boarding_open_mins", label: "Mở Boarding tự động", unit: "phút (T-)" },
  { key: "max_strikes", label: "Ngưỡng khóa Strike", unit: "lần" },
  { key: "lock_duration_days", label: "Thời gian khóa đặt chỗ", unit: "ngày" },
  { key: "max_cancel_per_trip", label: "Giới hạn hủy / chuyến", unit: "lần" },
  { key: "overlap_window_mins", label: "Khoảng chống trùng giờ", unit: "phút" },
];

const AVATAR_GRADIENTS = [
  "from-amber-500 to-orange-400",
  "from-sky-500 to-indigo-500",
  "from-pink-500 to-rose-400",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SV";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("appeals");

  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [t14Fallback, setT14Fallback] = useState(false);

  // Executive KPI & Trip Stats
  const [stats, setStats] = useState<AdminStatsResponse>({
    totalRevenuePaid: 0,
    activePassesCount: 0,
    lockedUsersCount: 0,
    pendingAppealsCount: 0,
    tripStats: [],
  });

  // Appeals
  const [appealStatus, setAppealStatus] = useState<string>("PENDING");
  const [appealSearch, setAppealSearch] = useState("");
  const [appeals, setAppeals] = useState<AdminAppealRow[]>([]);
  const [rejectingAppeal, setRejectingAppeal] = useState<AdminAppealRow | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  // Coordinators
  const [coordinators, setCoordinators] = useState<AuthUser[]>([]);
  const [createCoordOpen, setCreateCoordOpen] = useState(false);
  const [coordEmail, setCoordEmail] = useState("");
  const [coordName, setCoordName] = useState("");
  const [coordPassword, setCoordPassword] = useState("");

  // Transactions
  const [txStatus, setTxStatus] = useState<string>("");
  const [quickTxFilter, setQuickTxFilter] = useState<"" | "PAID" | "PENDING">("");
  const [txPage, setTxPage] = useState(0);
  const [txData, setTxData] = useState<PagedResponse<TransactionRow>>({
    items: [],
    total: 0,
    page: 0,
  });

  // Audit Logs
  const [auditEntity, setAuditEntity] = useState<string>("");
  const [auditPage, setAuditPage] = useState(0);
  const [auditData, setAuditData] = useState<PagedResponse<AuditLogRow>>({
    items: [],
    total: 0,
    page: 0,
  });

  // Locations (T-14)
  const [locations, setLocations] = useState<LocationItem[]>(DEMO_LOCATIONS);
  const [locName, setLocName] = useState("");
  const [locKind, setLocKind] = useState<"PICKUP_POINT" | "CAMPUS">("PICKUP_POINT");
  const [locNote, setLocNote] = useState("");
  const [locMapsUrl, setLocMapsUrl] = useState("");

  // System Configs (T-14)
  const [configs, setConfigs] = useState<SystemConfigMap>(DEFAULT_SYSTEM_CONFIGS);
  const [serverConfigKeys, setServerConfigKeys] = useState<string[] | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await apiFetch<AdminStatsResponse>("/api/admin/stats");
      setStats(res);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        setStats(DEMO_ADMIN_STATS);
      }
    }
  }, []);

  const loadAppeals = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ page: "0", size: "20" });
      if (appealStatus) qs.set("status", appealStatus);
      const res = await apiFetch<PagedResponse<AdminAppealRow>>(
        `/api/admin/appeals?${qs.toString()}`,
      );
      setAppeals(res.items ?? []);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        setAppeals(
          appealStatus
            ? DEMO_ADMIN_APPEALS.filter((a) => a.status === appealStatus)
            : DEMO_ADMIN_APPEALS,
        );
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Không tải được danh sách đơn mở khóa",
        });
      }
    }
  }, [appealStatus]);

  const loadCoordinators = useCallback(async () => {
    try {
      const list = await apiFetch<AuthUser[]>("/api/admin/coordinators");
      setCoordinators(list);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        setCoordinators(DEMO_ADMIN_COORDINATORS);
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Không tải được danh sách điều phối viên",
        });
      }
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ page: String(txPage), size: "10" });
      if (txStatus) qs.set("status", txStatus);
      const res = await apiFetch<PagedResponse<TransactionRow>>(
        `/api/admin/transactions?${qs.toString()}`,
      );
      setTxData(res);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        const filtered = txStatus
          ? DEMO_ADMIN_TRANSACTIONS.filter((t) => t.status === txStatus)
          : DEMO_ADMIN_TRANSACTIONS;
        setTxData({ items: filtered, total: filtered.length, page: 0 });
      }
    }
  }, [txPage, txStatus]);

  const loadAuditLogs = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ page: String(auditPage), size: "10" });
      if (auditEntity) qs.set("entityType", auditEntity);
      const res = await apiFetch<PagedResponse<AuditLogRow>>(
        `/api/admin/audit-logs?${qs.toString()}`,
      );
      setAuditData(res);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        const filtered = auditEntity
          ? DEMO_ADMIN_AUDIT_LOGS.filter((l) => l.entityType === auditEntity)
          : DEMO_ADMIN_AUDIT_LOGS;
        setAuditData({ items: filtered, total: filtered.length, page: 0 });
      }
    }
  }, [auditPage, auditEntity]);

  const loadT14Modules = useCallback(async () => {
    let fallback = false;
    try {
      const locRes = await apiFetch<LocationItem[] | { locations: LocationItem[] }>(
        "/api/admin/locations",
      );
      const list = Array.isArray(locRes) ? locRes : locRes.locations ?? [];
      if (list.length > 0) setLocations(list);
    } catch {
      fallback = true;
      setLocations(DEMO_LOCATIONS);
    }

    try {
      const cfgRes = await apiFetch<SystemConfigMap | { configs: SystemConfigMap }>(
        "/api/admin/configs",
      );
      const map =
        "configs" in cfgRes && typeof cfgRes.configs === "object"
          ? (cfgRes.configs as SystemConfigMap)
          : (cfgRes as SystemConfigMap);
      if (map && Object.keys(map).length > 0) {
        setServerConfigKeys(Object.keys(map));
        setConfigs({ ...DEFAULT_SYSTEM_CONFIGS, ...map });
      }
    } catch {
      fallback = true;
    }
    setT14Fallback(fallback);
  }, []);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "ADMIN") {
          router.replace(u.role === "COORDINATOR" ? "/coordinator" : "/trips");
          return;
        }
        setUser(u);
      })
      .catch((err) => {
        if (isBackendOfflineError(err)) {
          setDemoMode(true);
          setUser(DEMO_ADMIN_USER);
        } else {
          router.replace("/login");
        }
      });
  }, [router]);

  useEffect(() => {
    if (!user) return;
    loadStats();
    loadCoordinators();
    loadT14Modules();
  }, [user, loadStats, loadCoordinators, loadT14Modules]);

  useEffect(() => {
    if (!user) return;
    loadAppeals();
  }, [user, loadAppeals]);

  useEffect(() => {
    if (!user) return;
    loadTransactions();
  }, [user, loadTransactions]);

  useEffect(() => {
    if (!user) return;
    loadAuditLogs();
  }, [user, loadAuditLogs]);

  const avgFillRate = useMemo(() => {
    if (!stats.tripStats || stats.tripStats.length === 0) return 0;
    const sum = stats.tripStats.reduce((acc, row) => acc + row.fillRatePercent, 0);
    return Math.round((sum / stats.tripStats.length) * 10) / 10;
  }, [stats.tripStats]);

  const filteredAppeals = useMemo(() => {
    const q = appealSearch.trim().toLowerCase();
    if (!q) return appeals;
    return appeals.filter(
      (a) =>
        (a.studentId ?? "").toLowerCase().includes(q) ||
        a.fullName.toLowerCase().includes(q) ||
        a.email.toLowerCase().includes(q),
    );
  }, [appeals, appealSearch]);

  const quickTransactions = useMemo(() => {
    const list = quickTxFilter
      ? txData.items.filter((t) => t.status === quickTxFilter)
      : txData.items;
    return list.slice(0, 3);
  }, [txData.items, quickTxFilter]);

  async function handleReviewAppeal(
    appeal: AdminAppealRow,
    action: "APPROVE" | "REJECT",
    note?: string,
  ) {
    setBanner(null);
    if (action === "REJECT" && (!note || !note.trim())) {
      setBanner({ kind: "error", text: "Vui lòng nhập lý do từ chối đơn mở khóa." });
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch<AdminAppealRow>(`/api/admin/appeals/${appeal.id}/review`, {
        method: "POST",
        body: JSON.stringify({
          action,
          adminNote: note?.trim() || undefined,
        }),
      });
      setRejectingAppeal(null);
      setRejectNote("");
      setBanner({
        kind: "success",
        text:
          action === "APPROVE"
            ? `Đã duyệt mở khóa cho ${appeal.fullName} (locked_until = NULL, strike = 0).`
            : `Đã từ chối đơn của ${appeal.fullName} và gửi thông báo lý do.`,
      });
      await Promise.all([loadAppeals(), loadStats(), loadAuditLogs()]);
    } catch (err) {
      if (demoMode) {
        const nextStatus = action === "APPROVE" ? ("APPROVED" as const) : ("REJECTED" as const);
        setAppeals((prev) =>
          prev
            .map((a) =>
              a.id === appeal.id
                ? {
                    ...a,
                    status: nextStatus,
                    adminNote: note?.trim() || null,
                    reviewedAt: new Date().toISOString(),
                  }
                : a,
            )
            .filter((a) => !appealStatus || a.status === appealStatus),
        );
        setStats((prev) => ({
          ...prev,
          pendingAppealsCount: Math.max(0, prev.pendingAppealsCount - 1),
          lockedUsersCount:
            action === "APPROVE" ? Math.max(0, prev.lockedUsersCount - 1) : prev.lockedUsersCount,
        }));
        setRejectingAppeal(null);
        setRejectNote("");
        setBanner({
          kind: "success",
          text:
            action === "APPROVE"
              ? `Đã duyệt mở khóa cho ${appeal.fullName} (demo cục bộ).`
              : `Đã từ chối đơn của ${appeal.fullName} (demo cục bộ).`,
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Xử lý đơn mở khóa thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCoordinator(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSubmitting(true);
    try {
      await apiFetch<AuthUser>("/api/admin/coordinators", {
        method: "POST",
        body: JSON.stringify({
          email: coordEmail.trim(),
          fullName: coordName.trim(),
          password: coordPassword,
        }),
      });
      setCoordEmail("");
      setCoordName("");
      setCoordPassword("");
      setCreateCoordOpen(false);
      setBanner({ kind: "success", text: "Đã tạo tài khoản Điều phối viên mới." });
      await loadCoordinators();
    } catch (err) {
      if (demoMode) {
        const created: AuthUser = {
          id: `demo-coord-${Date.now()}`,
          studentId: null,
          email: coordEmail.trim(),
          fullName: coordName.trim(),
          role: "COORDINATOR",
          strikeCount: 0,
          lockedUntil: null,
          active: true,
        };
        setCoordinators((prev) => [created, ...prev]);
        setCoordEmail("");
        setCoordName("");
        setCoordPassword("");
        setCreateCoordOpen(false);
        setBanner({ kind: "success", text: "Đã tạo tài khoản Điều phối viên (demo cục bộ)." });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Tạo Điều phối viên thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleCoordinator(coord: AuthUser) {
    setBanner(null);
    setSubmitting(true);
    try {
      await apiFetch<AuthUser>(`/api/admin/coordinators/${coord.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active: !coord.active }),
      });
      await loadCoordinators();
    } catch (err) {
      if (demoMode) {
        setCoordinators((prev) =>
          prev.map((c) => (c.id === coord.id ? { ...c, active: !c.active } : c)),
        );
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Cập nhật trạng thái ĐPV thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateLocation(e: React.FormEvent) {
    e.preventDefault();
    if (locName.trim().length < 2) {
      setBanner({ kind: "error", text: "Tên địa điểm phải có ít nhất 2 ký tự." });
      return;
    }
    setSubmitting(true);
    try {
      await apiFetch<LocationItem>("/api/admin/locations", {
        method: "POST",
        body: JSON.stringify({
          name: locName.trim(),
          kind: locKind,
          addressNote: locNote.trim() || null,
          mapsUrl: locMapsUrl.trim() || null,
        }),
      });
      setLocName("");
      setLocNote("");
      setLocMapsUrl("");
      setBanner({ kind: "success", text: "Đã thêm địa điểm chuẩn mới." });
      await loadT14Modules();
    } catch (err) {
      if (t14Fallback) {
        setLocations((prev) => [
          {
            id: `loc-${Date.now()}`,
            name: locName.trim(),
            kind: locKind,
            addressNote: locNote.trim() || null,
            mapsUrl: locMapsUrl.trim() || null,
            active: true,
          },
          ...prev,
        ]);
        setLocName("");
        setLocNote("");
        setLocMapsUrl("");
        setBanner({
          kind: "success",
          text: "Đã thêm địa điểm vào danh sách cục bộ (chờ API BE T-14).",
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Thêm địa điểm thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleLocation(loc: LocationItem) {
    setSubmitting(true);
    try {
      await apiFetch<LocationItem>(`/api/admin/locations/${loc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !loc.active }),
      });
      await loadT14Modules();
    } catch (err) {
      if (t14Fallback) {
        setLocations((prev) =>
          prev.map((l) => (l.id === loc.id ? { ...l, active: !l.active } : l)),
        );
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Cập nhật địa điểm thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveConfigs(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setBanner(null);

    const allowedKeys = serverConfigKeys ?? Object.keys(configs);
    const payload: Record<string, string> = {};
    for (const key of allowedKeys) {
      const raw = (configs[key] ?? "").trim();
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isInteger(num) || num <= 0) {
        setBanner({
          kind: "error",
          text: `Giá trị cấu hình '${key}' phải là số nguyên dương.`,
        });
        return;
      }
      payload[key] = String(num);
    }

    setSubmitting(true);
    try {
      const res = await apiFetch<{ configs?: SystemConfigMap }>("/api/admin/configs", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      if (res?.configs) {
        setConfigs((prev) => ({ ...prev, ...res.configs }));
      }
      setBanner({ kind: "success", text: "Đã lưu cấu hình hệ thống & ghi Audit Log." });
      await loadAuditLogs();
    } catch (err) {
      if (t14Fallback) {
        setBanner({
          kind: "success",
          text: "Đã cập nhật cấu hình cục bộ (chờ API BE T-14 để lưu DB).",
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Lưu cấu hình thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6 text-sm text-slate-500">
        Đang tải bảng quản trị Admin...
      </main>
    );
  }

  const navItems: OpsNavItem[] = [
    {
      key: "stats",
      section: "Quản trị cốt lõi",
      label: "Tổng quan & Thống kê",
      icon: LayoutDashboard,
      active: activeTab === "stats",
      onClick: () => setActiveTab("stats"),
    },
    {
      key: "live-map",
      section: "Quản trị cốt lõi",
      label: "Bản đồ Live Fleet",
      icon: MapPin,
      active: activeTab === "live-map",
      onClick: () => setActiveTab("live-map"),
    },
    {
      key: "locations",
      section: "Quản trị cốt lõi",
      label: "Điểm đón & Campus",
      icon: MapPin,
      active: activeTab === "locations",
      onClick: () => setActiveTab("locations"),
    },
    {
      key: "coordinators",
      section: "Quản trị cốt lõi",
      label: "Điều phối viên",
      icon: Users,
      active: activeTab === "coordinators",
      onClick: () => setActiveTab("coordinators"),
    },
    {
      key: "transactions",
      section: "Quản trị cốt lõi",
      label: "Giao dịch PayOS",
      icon: Receipt,
      active: activeTab === "transactions",
      onClick: () => setActiveTab("transactions"),
    },
    {
      key: "appeals",
      section: "Quản trị cốt lõi",
      label: "Đơn mở khóa Strike",
      icon: Gavel,
      active: activeTab === "appeals",
      badge: stats.pendingAppealsCount,
      onClick: () => setActiveTab("appeals"),
    },
    {
      key: "audit-logs",
      section: "Hệ thống & An toàn",
      label: "Audit Log",
      icon: History,
      active: activeTab === "audit-logs",
      onClick: () => setActiveTab("audit-logs"),
    },
    {
      key: "configs",
      section: "Hệ thống & An toàn",
      label: "Cấu hình hệ thống",
      icon: Settings,
      active: activeTab === "configs",
      onClick: () => setActiveTab("configs"),
    },
  ];

  return (
    <OpsShell
      user={user}
      roleLabel="SYSTEM ADMIN"
      navItems={navItems}
      breadcrumb={["F-BUS Transit", "Quản trị Hệ thống"]}
      title="Bảng điều khiển Quản trị (/admin)"
      statusWidget={
        <div className="space-y-2.5 pt-1">
          <p className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Trạng thái hệ thống
          </p>
          <div className="liquid-glass-subtle flex items-center gap-2.5 rounded-xl border border-sky-200/60 bg-sky-50/40 p-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
              <CreditCard className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-sky-800">Hệ thống PayOS</p>
              <p className="truncate text-[11px] text-slate-600">
                <strong className="text-slate-900">{stats.activePassesCount}</strong> thẻ SV hoạt
                động
              </p>
            </div>
          </div>

          <div className="liquid-glass-subtle rounded-xl border border-rose-200/60 bg-rose-50/40 p-3">
            <div className="flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                <Gavel className="h-3.5 w-3.5" />
                <span>{stats.pendingAppealsCount} đơn Strike chờ</span>
              </span>
              {stats.pendingAppealsCount > 0 && (
                <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-rose-700">
                  Khẩn
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-slate-600">
              {stats.lockedUsersCount} tài khoản đang bị khóa đặt chỗ
            </p>
          </div>
        </div>
      }
      headerActions={
        <button
          type="button"
          onClick={() => setCreateCoordOpen(true)}
          className="liquid-glass-orange liquid-shine inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5 active:translate-y-0"
        >
          <UserPlus className="h-4 w-4" />
          <span>Tạo Điều phối viên</span>
        </button>
      }
    >
      <div className="space-y-6">
        {demoMode && (
          <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-800">
            <span className="font-medium">
              Chế độ xem trước Frontend (Backend 8080 chưa bật) — dữ liệu tương tác cục bộ.
            </span>
            <div className="flex flex-wrap items-center gap-3 font-bold">
              <Link href="/coordinator" className="text-slate-900 underline-offset-2 hover:underline">
                Xem màn /coordinator →
              </Link>
              <Link
                href="/coordinator/trips/demo-trip-0700/boarding"
                className="text-[#F37021] underline-offset-2 hover:underline"
              >
                Xem màn /boarding →
              </Link>
            </div>
          </div>
        )}

        {banner && (
          <div
            role="alert"
            className={`liquid-glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold ${
              banner.kind === "success"
                ? "border-emerald-200 bg-emerald-50/85 text-emerald-800"
                : "border-rose-200 bg-rose-50/85 text-rose-800"
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.kind === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Đóng thông báo"
              className="rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeTab === "live-map" && <LiveFleetPanel />}

        {/* ==================== 4. ROW 1: 4 EXECUTIVE KPI CARDS (Stats Tab Only) ==================== */}
        {activeTab === "stats" && (
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {/* KPI 1: Doanh thu PayOS */}
          <div className="liquid-glass group rounded-2xl border border-white/85 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Doanh thu PayOS</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200/60 bg-emerald-50 text-emerald-600 transition-transform group-hover:scale-105">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              {formatVnd(stats.totalRevenuePaid)}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-600">
                <ArrowUpRight className="mr-0.5 h-3 w-3" />
                PAID
              </span>
              <span>• Đối soát Webhook PayOS</span>
            </div>
          </div>

          {/* KPI 2: Thẻ tháng đang hoạt động */}
          <div className="liquid-glass group rounded-2xl border border-white/85 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Thẻ tháng đang hoạt động</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-200/60 bg-sky-50 text-sky-600 transition-transform group-hover:scale-105">
                <CreditCard className="h-4 w-4" />
              </div>
            </div>
            <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              {stats.activePassesCount} SV
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-semibold text-sky-600">
                Active
              </span>
              <span>• Đang còn hiệu lực</span>
            </div>
          </div>

          {/* KPI 3: Tỷ lệ lấp đầy trung bình */}
          <div className="liquid-glass group rounded-2xl border border-white/85 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Tỷ lệ lấp đầy trung bình</span>
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-orange-200/60 bg-orange-50 text-[#F37021] transition-transform group-hover:scale-105">
                <Armchair className="h-4 w-4" />
              </div>
            </div>
            <div className="font-display text-2xl font-extrabold tracking-tight text-slate-900">
              {avgFillRate}%
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>
                {stats.tripStats.length} chuyến · {stats.lockedUsersCount} SV khóa
              </span>
            </div>
          </div>

          {/* KPI 4: Đơn mở khóa chờ duyệt */}
          <div className="liquid-glass group rounded-2xl border border-rose-200/70 bg-gradient-to-br from-white/80 to-rose-50/45 p-5 transition-all hover:-translate-y-0.5 hover:shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Đơn mở khóa chờ duyệt</span>
              {stats.pendingAppealsCount > 0 ? (
                <span className="animate-pulse rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-700">
                  Cần xử lý
                </span>
              ) : (
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                  Ổn định
                </span>
              )}
            </div>
            <div className="font-display text-2xl font-extrabold tracking-tight text-rose-600">
              {stats.pendingAppealsCount} đơn
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Clock className="h-3.5 w-3.5 text-rose-500" />
              <span>
                {stats.pendingAppealsCount > 0
                  ? "Khiếu nại khóa Strike chờ duyệt"
                  : "Đã xử lý toàn bộ đơn"}
              </span>
            </div>
          </div>
          </section>
        )}

        {/* ==================== TAB: APPEALS (Default Stitch Screen 09) ==================== */}
        {activeTab === "appeals" && (
          <div className="space-y-6">
            {/* ROW 2: MAIN LIQUID GLASS CARD — XÉT DUYỆT ĐƠN MỞ KHÓA STRIKE */}
            <section className="liquid-glass rounded-2xl border border-white/85 p-6">
              <div className="mb-5 flex flex-col justify-between gap-4 border-b border-slate-200/70 pb-5 lg:flex-row lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900">
                      Xét duyệt Đơn mở khóa Strike (strike_appeals)
                    </h2>
                    <span className="rounded-full border border-orange-200 bg-orange-100 px-2 py-0.5 text-xs font-bold text-[#F37021]">
                      {filteredAppeals.length} đơn
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Sinh viên bị khóa đặt chỗ online 7 ngày do dính 3/3 Strike gửi đơn khiếu nại kèm
                    lý do bất khả kháng.
                  </p>
                </div>

                {/* Search + Status Pills */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Tìm MSSV, tên SV..."
                      value={appealSearch}
                      onChange={(e) => setAppealSearch(e.target.value)}
                      className="w-48 rounded-xl border border-slate-200 bg-white/75 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#F37021] focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                    />
                  </div>

                  <div className="flex items-center gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1 text-xs font-semibold">
                    {[
                      { id: "PENDING", label: "Chờ duyệt" },
                      { id: "APPROVED", label: "Đã duyệt" },
                      { id: "REJECTED", label: "Từ chối" },
                      { id: "", label: "Tất cả" },
                    ].map((f) => (
                      <button
                        key={f.id || "all"}
                        type="button"
                        onClick={() => setAppealStatus(f.id)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] transition ${
                          appealStatus === f.id
                            ? "bg-white font-bold text-[#F37021] shadow-xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3.5">
                {filteredAppeals.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500">
                    Không có đơn xin mở khóa nào trong mục này.
                  </p>
                ) : (
                  filteredAppeals.map((a, idx) => (
                    <div
                      key={a.id}
                      className="flex flex-col justify-between gap-4 rounded-xl border border-white/85 bg-white/65 p-4 transition-all hover:bg-white/95 hover:shadow-md lg:flex-row lg:items-center"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr font-display text-sm font-bold text-white shadow-sm ${
                            AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length]
                          }`}
                        >
                          {getInitials(a.fullName)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{a.fullName}</span>
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                              {a.studentId ?? "SV"}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                                a.status === "PENDING"
                                  ? "border-rose-200 bg-rose-100 text-rose-700"
                                  : a.status === "APPROVED"
                                    ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                                    : "border-slate-200 bg-slate-100 text-slate-700"
                              }`}
                            >
                              {a.status === "PENDING" ? "Chờ duyệt" : a.status}
                            </span>
                            <span className="text-xs text-slate-400">
                              • {a.email} · {formatDateTimeVN(a.createdAt)}
                            </span>
                          </div>

                          <div className="rounded-lg border border-slate-200/60 bg-slate-50/85 p-2.5 text-xs leading-relaxed text-slate-600">
                            <span className="font-semibold text-slate-800">Lý do:</span> &ldquo;
                            {a.reason}&rdquo;
                            {a.adminNote && (
                              <span className="mt-1 block text-[11px] text-slate-500">
                                <strong>Ghi chú Admin:</strong> {a.adminNote}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {a.status === "PENDING" && (
                        <div className="flex shrink-0 items-center gap-2 self-end lg:self-center">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => handleReviewAppeal(a, "APPROVE")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-all hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Duyệt mở khóa</span>
                          </button>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => {
                              setRejectingAppeal(a);
                              setRejectNote("");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-600 transition-all hover:bg-rose-50 disabled:opacity-50"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Từ chối</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              {/* Bottom Notice matching Screen 09 */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-3 text-xs text-slate-500">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Khi &ldquo;Duyệt mở khóa&rdquo;, hệ thống sẽ reset Strike về 0/3 và gửi thông
                    báo In-app tới sinh viên.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAppealStatus("")}
                  className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
                >
                  <span>Xem tất cả đơn đã xử lý</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </section>

            {/* ROW 3: 2-COLUMN COMPACT ADMIN OVERVIEW GRID (Stitch Screen 09) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* LEFT CARD: Đối soát Giao dịch PayOS gần đây */}
              <section className="liquid-glass flex flex-col justify-between rounded-2xl border border-white/85 p-6">
                <div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600">
                        <Receipt className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          Đối soát Giao dịch PayOS gần đây
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Đồng bộ tự động qua Webhook PayOS tức thì
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1 text-[11px] font-semibold">
                      {(
                        [
                          { id: "", label: "Tất cả" },
                          { id: "PAID", label: "PAID" },
                          { id: "PENDING", label: "PENDING" },
                        ] as const
                      ).map((f) => (
                        <button
                          key={f.id || "all"}
                          type="button"
                          onClick={() => setQuickTxFilter(f.id)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            quickTxFilter === f.id
                              ? "bg-white text-slate-900 shadow-xs"
                              : "text-slate-500 hover:text-slate-800"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    {quickTransactions.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between rounded-xl border border-white/85 bg-white/65 p-3 transition-all hover:bg-white"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              t.status === "PAID"
                                ? "bg-emerald-50 text-emerald-600"
                                : t.status === "PENDING"
                                  ? "bg-amber-50 text-amber-600"
                                  : "bg-slate-100 text-slate-400"
                            }`}
                          >
                            {t.status === "PAID" ? (
                              <Check className="h-4 w-4" />
                            ) : t.status === "PENDING" ? (
                              <Hourglass className="h-4 w-4" />
                            ) : (
                              <X className="h-4 w-4" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono text-xs font-bold ${
                                  t.status === "CANCELLED" ? "text-slate-500" : "text-slate-900"
                                }`}
                              >
                                #{t.orderCode}
                              </span>
                              <span className="text-xs text-slate-400">•</span>
                              <span className="font-mono text-xs font-semibold text-slate-600">
                                {t.studentId ?? "—"}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {t.fullName} · {formatDateTimeVN(t.paidAt ?? t.createdAt)}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <div
                            className={`font-display text-xs font-bold ${
                              t.status === "CANCELLED"
                                ? "text-slate-400 line-through"
                                : "text-slate-900"
                            }`}
                          >
                            {formatVnd(t.amount)}
                          </div>
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.2 text-[10px] font-extrabold ${
                              t.status === "PAID"
                                ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                                : t.status === "PENDING"
                                  ? "border-amber-200 bg-amber-100 text-amber-700"
                                  : "border-slate-200 bg-slate-100 text-slate-600"
                            }`}
                          >
                            {t.status}
                          </span>
                        </div>
                      </div>
                    ))}
                    {quickTransactions.length === 0 && (
                      <p className="py-6 text-center text-xs text-slate-500">
                        Không có giao dịch PayOS nào khớp bộ lọc.
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-4 text-xs">
                  <span className="text-slate-400">Tự động kiểm tra Webhook 3s/lần</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("transactions")}
                    className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
                  >
                    <span>Xem toàn bộ giao dịch</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>

              {/* RIGHT CARD: Cấu hình hệ thống (system_configs) & Audit Log */}
              <section className="liquid-glass flex flex-col justify-between rounded-2xl border border-white/85 p-6">
                <div>
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600">
                        <Sliders className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900">
                          Cấu hình hệ thống (system_configs) & Audit Log
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Tham số quy định thời gian, giá vé & chính sách Strike
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSaveConfigs()}
                      className="liquid-glass-orange rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
                    >
                      {submitting ? "Đang lưu..." : "Lưu cấu hình"}
                    </button>
                  </div>

                  {/* Quick Editable 5-Box Grid matching Screen 09 */}
                  <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Giá thẻ tháng (VNĐ)
                      </span>
                      <input
                        type="text"
                        value={configs.pass_price ?? ""}
                        onChange={(e) =>
                          setConfigs((p) => ({ ...p, pass_price: e.target.value }))
                        }
                        className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </label>
                    <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Cảnh báo (phút T-)
                      </span>
                      <input
                        type="text"
                        value={configs.cutoff_warn_mins ?? ""}
                        onChange={(e) =>
                          setConfigs((p) => ({ ...p, cutoff_warn_mins: e.target.value }))
                        }
                        className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </label>
                    <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Hạn hủy (phút T-)
                      </span>
                      <input
                        type="text"
                        value={configs.cutoff_cancel_mins ?? ""}
                        onChange={(e) =>
                          setConfigs((p) => ({ ...p, cutoff_cancel_mins: e.target.value }))
                        }
                        className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </label>
                    <label className="rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Mở Boarding (phút)
                      </span>
                      <input
                        type="text"
                        value={configs.boarding_open_mins ?? ""}
                        onChange={(e) =>
                          setConfigs((p) => ({ ...p, boarding_open_mins: e.target.value }))
                        }
                        className="w-full border-0 bg-transparent p-0 font-mono text-xs font-bold text-slate-900 focus:outline-none"
                      />
                    </label>
                    <label className="col-span-2 rounded-xl border border-slate-200/70 bg-white/75 p-2.5">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Ngưỡng Strike / Số ngày khóa
                      </span>
                      <div className="flex items-center gap-2 font-mono text-xs font-bold text-slate-900">
                        <input
                          type="text"
                          value={configs.max_strikes ?? ""}
                          onChange={(e) =>
                            setConfigs((p) => ({ ...p, max_strikes: e.target.value }))
                          }
                          className="w-10 border-b border-slate-300 bg-transparent p-0 text-center focus:border-[#F37021] focus:outline-none"
                        />
                        <span className="font-sans font-medium text-slate-500">lần / khóa</span>
                        <input
                          type="text"
                          value={configs.lock_duration_days ?? ""}
                          onChange={(e) =>
                            setConfigs((p) => ({ ...p, lock_duration_days: e.target.value }))
                          }
                          className="w-10 border-b border-slate-300 bg-transparent p-0 text-center focus:border-[#F37021] focus:outline-none"
                        />
                        <span className="font-sans font-medium text-slate-500">ngày</span>
                      </div>
                    </label>
                  </div>

                  {/* 2 Latest Audit Log Rows */}
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                        <FileText className="h-3.5 w-3.5 text-slate-400" />
                        <span>Audit Log gần nhất</span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {auditData.items.slice(0, 2).length} thao tác vừa ghi nhận
                      </span>
                    </div>
                    <div className="space-y-2">
                      {auditData.items.slice(0, 2).map((log, i) => (
                        <div
                          key={log.id}
                          className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/90 p-2.5 text-xs"
                        >
                          <History
                            className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                              i === 0 ? "text-[#F37021]" : "text-sky-600"
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-slate-800">
                              <span className="font-bold text-slate-900">{log.actorEmail}</span> ·{" "}
                              <span className="font-mono text-[11px] font-semibold text-[#F37021]">
                                {log.action} {log.entityType}
                              </span>
                            </div>
                            <p className="truncate text-[11px] text-slate-500">
                              {log.reason || formatDateTimeVN(log.createdAt)}
                            </p>
                          </div>
                        </div>
                      ))}
                      {auditData.items.length === 0 && (
                        <p className="py-2 text-center text-xs text-slate-500">
                          Chưa có nhật ký Audit Log.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-200/60 pt-4 text-xs">
                  <span className="text-slate-400">Ghi nhận mọi thay đổi hệ thống</span>
                  <button
                    type="button"
                    onClick={() => setActiveTab("audit-logs")}
                    className="inline-flex items-center gap-1 font-semibold text-[#F37021] hover:underline"
                  >
                    <span>Xem toàn bộ Audit Trail</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* ==================== TAB: STATS ==================== */}
        {activeTab === "stats" && (
          <section className="liquid-glass rounded-2xl border border-white/85 p-6">
            <div className="mb-4 flex items-center gap-2.5 border-b border-slate-200/70 pb-4">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                <BarChart3 className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Thống kê tỷ lệ lấp đầy theo chuyến (GROUP BY)
              </h2>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 text-[11px] uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Tuyến xe</th>
                    <th className="py-2.5 pr-4">Giờ chạy</th>
                    <th className="py-2.5 pr-4">Đã lên / Sức chứa</th>
                    <th className="py-2.5 pr-4">No-show</th>
                    <th className="py-2.5">Tỷ lệ lấp đầy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {stats.tripStats.map((row) => (
                    <tr key={row.tripId} className="hover:bg-white/60">
                      <td className="py-3 pr-4 font-bold text-slate-900">
                        {row.origin} → {row.destination}
                      </td>
                      <td className="py-3 pr-4 text-slate-500">
                        {formatDateTimeVN(row.departureTime)}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-slate-800">
                        {row.boardedCount} / {row.capacity}
                      </td>
                      <td className="py-3 pr-4 font-semibold text-rose-600">{row.noShowCount}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className="h-full bg-[#F37021]"
                              style={{ width: `${Math.min(100, row.fillRatePercent)}%` }}
                            />
                          </div>
                          <span className="font-bold text-slate-900">{row.fillRatePercent}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {stats.tripStats.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        Chưa có dữ liệu thống kê chuyến.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==================== TAB: LOCATIONS ==================== */}
        {activeTab === "locations" && (
          <div className="mx-auto flex min-h-[calc(100dvh-11rem)] w-full max-w-5xl items-center justify-center">
            <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="liquid-glass rounded-2xl border border-white/85 p-6">
              <div className="mb-4 flex items-center gap-2.5 border-b border-slate-200/70 pb-3">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Thêm Địa điểm chuẩn
                  </h2>
                  {t14Fallback && (
                    <p className="text-[11px] font-medium text-amber-700">
                      Chế độ demo cục bộ (chờ BE T-14 `/api/admin/locations`).
                    </p>
                  )}
                </div>
              </div>

              <form onSubmit={handleCreateLocation} className="space-y-3">
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Tên địa điểm</span>
                  <input
                    type="text"
                    required
                    placeholder="Vd: Vinhomes Grand Park"
                    value={locName}
                    onChange={(e) => setLocName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold focus:border-[#F37021] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Loại địa điểm</span>
                  <select
                    value={locKind}
                    onChange={(e) => setLocKind(e.target.value as "PICKUP_POINT" | "CAMPUS")}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold focus:border-[#F37021] focus:outline-none"
                  >
                    <option value="PICKUP_POINT">PICKUP_POINT (Điểm đón)</option>
                    <option value="CAMPUS">CAMPUS (Trường ĐH FPT)</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Ghi chú vị trí</span>
                  <input
                    type="text"
                    placeholder="Vd: Cổng chính đối diện nhà bảo vệ"
                    value={locNote}
                    onChange={(e) => setLocNote(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs focus:border-[#F37021] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-bold text-slate-600">Google Maps URL</span>
                  <input
                    type="url"
                    placeholder="https://maps.google.com/?q=..."
                    value={locMapsUrl}
                    onChange={(e) => setLocMapsUrl(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs focus:border-[#F37021] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-orange liquid-shine w-full rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submitting ? "Đang lưu..." : "Thêm địa điểm chuẩn"}
                </button>
              </form>
            </section>

            <section className="liquid-glass flex flex-col rounded-2xl border border-white/85 p-6">
              <h2 className="mb-4 flex min-h-[28px] items-center border-b border-slate-200/70 pb-3 font-display text-base font-bold text-slate-900">
                Danh mục Địa điểm ({locations.length})
              </h2>
              <div className="space-y-2.5">
                {locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/85 bg-white/65 p-3.5 transition hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">{loc.name}</span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {loc.kind}
                        </span>
                      </div>
                      {loc.addressNote && (
                        <p className="mt-0.5 text-xs text-slate-500">{loc.addressNote}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleToggleLocation(loc)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                        loc.active
                          ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                          : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                      }`}
                    >
                      {loc.active ? "Đang hiện" : "Đã ẩn"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
            </div>
          </div>
        )}

        {/* ==================== TAB: COORDINATORS ==================== */}
        {activeTab === "coordinators" && (
          <section className="liquid-glass rounded-2xl border border-white/85 p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Danh sách Điều phối viên ({coordinators.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Tài khoản ĐPV đăng nhập tại /login và điều hành chuyến tại /coordinator.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreateCoordOpen(true)}
                className="liquid-glass-orange inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Thêm ĐPV</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {coordinators.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/85 bg-white/65 p-3.5 transition hover:bg-white"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-xs font-bold text-[#F37021]">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900">{c.fullName}</p>
                      <p className="text-xs text-slate-500">{c.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        c.active
                          ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                          : "border-rose-200 bg-rose-100 text-rose-700"
                      }`}
                    >
                      {c.active ? "Hoạt động" : "Đã khóa"}
                    </span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleToggleCoordinator(c)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      {c.active ? "Khóa tài khoản" : "Mở khóa"}
                    </button>
                  </div>
                </div>
              ))}
              {coordinators.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  Chưa có tài khoản Điều phối viên nào.
                </p>
              )}
            </div>
          </section>
        )}

        {/* ==================== TAB: TRANSACTIONS ==================== */}
        {activeTab === "transactions" && (
          <section className="liquid-glass rounded-2xl border border-white/85 p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600">
                  <Receipt className="h-4 w-4" />
                </div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Đối soát Giao dịch PayOS ({txData.total})
                </h2>
              </div>
              <div className="flex gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1">
                {["", "PAID", "PENDING", "CANCELLED"].map((st) => (
                  <button
                    key={st || "all"}
                    type="button"
                    onClick={() => {
                      setTxPage(0);
                      setTxStatus(st);
                    }}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      txStatus === st
                        ? "bg-white text-[#F37021] shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {st || "Tất cả"}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 text-[11px] uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Order Code</th>
                    <th className="py-2.5 pr-4">Sinh viên</th>
                    <th className="py-2.5 pr-4">Số tiền</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    <th className="py-2.5">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60">
                  {txData.items.map((t) => (
                    <tr key={t.id} className="hover:bg-white/60">
                      <td className="py-3 pr-4 font-mono font-bold text-slate-900">
                        #{t.orderCode}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="font-semibold text-slate-900">{t.fullName}</span>{" "}
                        <span className="font-mono text-slate-500">({t.studentId ?? "—"})</span>
                      </td>
                      <td className="py-3 pr-4 font-bold text-slate-900">{formatVnd(t.amount)}</td>
                      <td className="py-3 pr-4">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            t.status === "PAID"
                              ? "border-emerald-200 bg-emerald-100 text-emerald-700"
                              : t.status === "PENDING"
                                ? "border-amber-200 bg-amber-100 text-amber-700"
                                : "border-slate-200 bg-slate-100 text-slate-600"
                          }`}
                        >
                          {t.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-500">
                        {formatDateTimeVN(t.paidAt ?? t.createdAt)}
                      </td>
                    </tr>
                  ))}
                  {txData.items.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">
                        Không có giao dịch nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Trang {txPage + 1}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={txPage === 0}
                  onClick={() => setTxPage((p) => Math.max(0, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={(txPage + 1) * 10 >= txData.total}
                  onClick={() => setTxPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB: AUDIT LOGS ==================== */}
        {activeTab === "audit-logs" && (
          <section className="liquid-glass rounded-2xl border border-white/85 p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                  <History className="h-4 w-4" />
                </div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Nhật ký Audit Log ({auditData.total})
                </h2>
              </div>
              <div className="flex gap-1 rounded-xl border border-slate-200/60 bg-slate-100/80 p-1">
                {["", "trip", "appeal", "user", "config"].map((ent) => (
                  <button
                    key={ent || "all"}
                    type="button"
                    onClick={() => {
                      setAuditPage(0);
                      setAuditEntity(ent);
                    }}
                    className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                      auditEntity === ent
                        ? "bg-white text-[#F37021] shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    {ent || "Tất cả"}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {auditData.items.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-white/85 bg-white/65 p-3.5 text-xs transition hover:bg-white"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-orange-100 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F37021]">
                        {log.action}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                        {log.entityType}
                      </span>
                      <strong className="text-slate-900">{log.actorEmail}</strong>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {formatDateTimeVN(log.createdAt)}
                    </span>
                  </div>
                  {log.reason && (
                    <p className="mt-1.5 text-slate-700">
                      <strong>Lý do:</strong> {log.reason}
                    </p>
                  )}
                </div>
              ))}
              {auditData.items.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">Chưa có nhật ký nào.</p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>Trang {auditPage + 1}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={auditPage === 0}
                  onClick={() => setAuditPage((p) => Math.max(0, p - 1))}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={(auditPage + 1) * 10 >= auditData.total}
                  onClick={() => setAuditPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1 font-semibold disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB: SYSTEM CONFIGS ==================== */}
        {activeTab === "configs" && (
          <section className="liquid-glass rounded-2xl border border-white/85 p-6">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-200 bg-sky-50 text-sky-600">
                  <Sliders className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Cấu hình tham số hệ thống (system_configs)
                  </h2>
                  <p className="text-xs text-slate-500">
                    {t14Fallback
                      ? "Chế độ demo cục bộ (chờ BE T-14 `/api/admin/configs`)."
                      : "Thay đổi áp dụng ngay cho các giao dịch mới."}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveConfigs} className="space-y-4">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {CONFIG_LABELS.filter(
                  (item) => !serverConfigKeys || serverConfigKeys.includes(item.key),
                ).map((item) => (
                  <label
                    key={item.key}
                    className="block rounded-xl border border-white/85 bg-white/70 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{item.label}</span>
                      <span className="text-[10px] font-semibold text-slate-500">{item.unit}</span>
                    </div>
                    <input
                      type="text"
                      required
                      value={configs[item.key] ?? ""}
                      onChange={(e) =>
                        setConfigs((prev) => ({ ...prev, [item.key]: e.target.value }))
                      }
                      className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-[#F37021] focus:outline-none"
                    />
                  </label>
                ))}
                {(serverConfigKeys ?? [])
                  .filter((k) => !CONFIG_LABELS.some((c) => c.key === k))
                  .map((extraKey) => (
                    <label
                      key={extraKey}
                      className="block rounded-xl border border-white/85 bg-white/70 p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-900">
                          {extraKey}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">tham số</span>
                      </div>
                      <input
                        type="text"
                        required
                        value={configs[extraKey] ?? ""}
                        onChange={(e) =>
                          setConfigs((prev) => ({ ...prev, [extraKey]: e.target.value }))
                        }
                        className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:border-[#F37021] focus:outline-none"
                      />
                    </label>
                  ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-orange liquid-shine rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submitting ? "Đang lưu..." : "Lưu cấu hình hệ thống"}
                </button>
              </div>
            </form>
          </section>
        )}
      </div>

      {/* Reject Appeal Modal */}
      {rejectingAppeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="liquid-glass w-full max-w-md rounded-3xl bg-white/95 p-6 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-rose-700">
              Từ chối đơn mở khóa — {rejectingAppeal.fullName}
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleReviewAppeal(rejectingAppeal, "REJECT", rejectNote);
              }}
              className="mt-4 space-y-3"
            >
              <label className="block">
                <span className="text-xs font-bold text-slate-800">
                  Lý do từ chối <span className="text-rose-600">*</span>
                </span>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  placeholder="Nhập lý do gửi lại cho sinh viên..."
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs focus:border-[#F37021] focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setRejectingAppeal(null)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-black/5"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submitting ? "Đang xử lý..." : "Xác nhận từ chối"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Coordinator Modal */}
      {createCoordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="liquid-glass w-full max-w-md rounded-3xl bg-white/95 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Tạo tài khoản Điều phối viên
              </h2>
              <button
                type="button"
                onClick={() => setCreateCoordOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-black/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCoordinator} className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Email ĐPV</span>
                <input
                  type="email"
                  required
                  placeholder="dpv1@fpt.edu.vn"
                  value={coordEmail}
                  onChange={(e) => setCoordEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F37021] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Họ tên ĐPV</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  placeholder="Trần Minh Hoàng"
                  value={coordName}
                  onChange={(e) => setCoordName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F37021] focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-600">Mật khẩu (&gt;= 6 ký tự)</span>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={coordPassword}
                  onChange={(e) => setCoordPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#F37021] focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setCreateCoordOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-black/5"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-orange rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submitting ? "Đang tạo..." : "Tạo tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </OpsShell>
  );
}
