"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Gavel,
  History,
  LayoutDashboard,
  MapPin,
  Receipt,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/layout/OpsShell";
import { LiveFleetPanel } from "@/components/ops/LiveFleetPanel";
import { AdminAppealsTab } from "@/components/admin/AdminAppealsTab";
import { AdminAuditLogsTab } from "@/components/admin/AdminAuditLogsTab";
import { AdminConfigsTab } from "@/components/admin/AdminConfigsTab";
import { AdminCoordinatorsTab } from "@/components/admin/AdminCoordinatorsTab";
import { AdminLocationsTab } from "@/components/admin/AdminLocationsTab";
import { AdminStatsSection } from "@/components/admin/AdminStatsSection";
import { AdminTransactionsTab } from "@/components/admin/AdminTransactionsTab";
import { CreateCoordinatorModal } from "@/components/admin/CreateCoordinatorModal";
import { RejectAppealModal } from "@/components/admin/RejectAppealModal";
import { apiFetch, AuthUser } from "@/lib/api";
import {
  DEFAULT_SYSTEM_CONFIGS,
  DEMO_ADMIN_APPEALS,
  DEMO_ADMIN_AUDIT_LOGS,
  DEMO_ADMIN_COORDINATORS,
  DEMO_ADMIN_STATS,
  DEMO_ADMIN_STRIKES,
  DEMO_ADMIN_TRANSACTIONS,
  DEMO_ADMIN_USER,
  DEMO_LOCATIONS,
  isBackendOfflineError,
} from "@/lib/opsMockData";
import type {
  AdminAppealRow,
  AdminStatsResponse,
  AdminTab,
  AuditLogRow,
  PagedResponse,
  StrikeUserRow,
  SystemConfigMap,
  TransactionRow,
} from "@/types/admin";
import type { LocationItem } from "@/types/coordinator";

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("appeals");

  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [t14Fallback, setT14Fallback] = useState(false);

  const [stats, setStats] = useState<AdminStatsResponse>({
    totalRevenuePaid: 0,
    activePassesCount: 0,
    lockedUsersCount: 0,
    pendingAppealsCount: 0,
    tripStats: [],
  });

  const [appealStatus, setAppealStatus] = useState<string>("PENDING");
  const [appealSearch, setAppealSearch] = useState("");
  const [appeals, setAppeals] = useState<AdminAppealRow[]>([]);
  const [strikes, setStrikes] = useState<StrikeUserRow[]>([]);
  const [rejectingAppeal, setRejectingAppeal] = useState<AdminAppealRow | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const [coordinators, setCoordinators] = useState<AuthUser[]>([]);
  const [createCoordOpen, setCreateCoordOpen] = useState(false);
  const [coordEmail, setCoordEmail] = useState("");
  const [coordName, setCoordName] = useState("");
  const [coordPassword, setCoordPassword] = useState("");

  const [txStatus, setTxStatus] = useState<string>("");
  const [quickTxFilter, setQuickTxFilter] = useState<"" | "PAID" | "PENDING">("");
  const [txPage, setTxPage] = useState(0);
  const [txData, setTxData] = useState<PagedResponse<TransactionRow>>({
    items: [],
    total: 0,
    page: 0,
  });

  const [auditEntity, setAuditEntity] = useState<string>("");
  const [auditPage, setAuditPage] = useState(0);
  const [auditData, setAuditData] = useState<PagedResponse<AuditLogRow>>({
    items: [],
    total: 0,
    page: 0,
  });

  const [locations, setLocations] = useState<LocationItem[]>(DEMO_LOCATIONS);
  const [editingLocation, setEditingLocation] = useState<LocationItem | null>(null);
  const [locName, setLocName] = useState("");
  const [locKind, setLocKind] = useState<LocationItem["kind"]>("PICKUP_POINT");
  const [locNote, setLocNote] = useState("");
  const [locMapsUrl, setLocMapsUrl] = useState("");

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

  const loadStrikes = useCallback(async () => {
    try {
      const res = await apiFetch<{ users: StrikeUserRow[] }>("/api/admin/strikes");
      setStrikes(res.users ?? []);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        setStrikes(DEMO_ADMIN_STRIKES);
      }
    }
  }, []);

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
    loadStrikes();
    loadCoordinators();
    loadT14Modules();
  }, [user, loadStats, loadStrikes, loadCoordinators, loadT14Modules]);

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
      await Promise.all([loadAppeals(), loadStrikes(), loadStats(), loadAuditLogs()]);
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

  async function handleResetStrike(student: StrikeUserRow, reason?: string) {
    setBanner(null);
    setSubmitting(true);
    try {
      await apiFetch<StrikeUserRow>(`/api/admin/strikes/${student.id}/reset`, {
        method: "POST",
        body: JSON.stringify({ reason: reason || "Admin mở khóa Strike thủ công" }),
      });
      setBanner({
        kind: "success",
        text: `Đã mở khóa & reset Strike về 0 cho ${student.fullName} (${student.studentId ?? "SV"}).`,
      });
      await Promise.all([loadStrikes(), loadStats(), loadAuditLogs()]);
    } catch (err) {
      if (demoMode) {
        setStrikes((prev) => prev.filter((s) => s.id !== student.id));
        setStats((prev) => ({
          ...prev,
          lockedUsersCount: Math.max(0, prev.lockedUsersCount - 1),
        }));
        setBanner({
          kind: "success",
          text: `Đã mở khóa Strike cho ${student.fullName} (demo cục bộ).`,
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Mở khóa Strike thất bại",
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

  function resetLocationForm() {
    setEditingLocation(null);
    setLocName("");
    setLocKind("PICKUP_POINT");
    setLocNote("");
    setLocMapsUrl("");
  }

  function handleStartEditLocation(loc: LocationItem) {
    setEditingLocation(loc);
    setLocName(loc.name);
    setLocKind(loc.kind);
    setLocNote(loc.addressNote ?? "");
    setLocMapsUrl(loc.mapsUrl ?? "");
  }

  async function handleSubmitLocation(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (locName.trim().length < 2) {
      setBanner({ kind: "error", text: "Tên địa điểm phải có ít nhất 2 ký tự." });
      return;
    }
    setSubmitting(true);
    const payload = {
      name: locName.trim(),
      kind: locKind,
      addressNote: locNote.trim() || null,
      mapsUrl: locMapsUrl.trim() || null,
    };

    try {
      if (editingLocation) {
        await apiFetch<LocationItem>(`/api/admin/locations/${editingLocation.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setBanner({ kind: "success", text: `Đã cập nhật địa điểm "${payload.name}".` });
      } else {
        await apiFetch<LocationItem>("/api/admin/locations", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setBanner({ kind: "success", text: "Đã thêm địa điểm chuẩn mới." });
      }
      resetLocationForm();
      await loadT14Modules();
    } catch (err) {
      if (t14Fallback) {
        if (editingLocation) {
          setLocations((prev) =>
            prev.map((l) => (l.id === editingLocation.id ? { ...l, ...payload } : l)),
          );
          setBanner({
            kind: "success",
            text: "Đã cập nhật địa điểm cục bộ (chờ API BE T-14).",
          });
        } else {
          setLocations((prev) => [
            { id: `loc-${Date.now()}`, ...payload, active: true },
            ...prev,
          ]);
          setBanner({
            kind: "success",
            text: "Đã thêm địa điểm vào danh sách cục bộ (chờ API BE T-14).",
          });
        }
        resetLocationForm();
      } else {
        setBanner({
          kind: "error",
          text:
            err instanceof Error
              ? err.message
              : editingLocation
                ? "Cập nhật địa điểm thất bại"
                : "Thêm địa điểm thất bại",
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
      section: "Hệ thống & An toàn",
      label: "Đơn mở khóa Strike",
      icon: ShieldCheck,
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

        {activeTab === "stats" && <AdminStatsSection stats={stats} avgFillRate={avgFillRate} />}

        {activeTab === "appeals" && (
          <AdminAppealsTab
            filteredAppeals={filteredAppeals}
            appealSearch={appealSearch}
            onAppealSearchChange={setAppealSearch}
            appealStatus={appealStatus}
            onAppealStatusChange={setAppealStatus}
            strikes={strikes}
            quickTransactions={quickTransactions}
            quickTxFilter={quickTxFilter}
            onQuickTxFilterChange={setQuickTxFilter}
            configs={configs}
            onConfigChange={(key, value) => setConfigs((p) => ({ ...p, [key]: value }))}
            auditItems={auditData.items}
            submitting={submitting}
            onReviewAppeal={handleReviewAppeal}
            onStartReject={(a) => {
              setRejectingAppeal(a);
              setRejectNote("");
            }}
            onResetStrike={handleResetStrike}
            onSaveConfigs={() => handleSaveConfigs()}
            onNavigateTab={setActiveTab}
          />
        )}

        {activeTab === "locations" && (
          <AdminLocationsTab
            locations={locations}
            t14Fallback={t14Fallback}
            submitting={submitting}
            editingLocation={editingLocation}
            locName={locName}
            onLocNameChange={setLocName}
            locKind={locKind}
            onLocKindChange={setLocKind}
            locNote={locNote}
            onLocNoteChange={setLocNote}
            locMapsUrl={locMapsUrl}
            onLocMapsUrlChange={setLocMapsUrl}
            onSubmit={handleSubmitLocation}
            onStartEdit={handleStartEditLocation}
            onCancelEdit={resetLocationForm}
            onToggleLocation={handleToggleLocation}
          />
        )}

        {activeTab === "coordinators" && (
          <AdminCoordinatorsTab
            coordinators={coordinators}
            submitting={submitting}
            onOpenCreate={() => setCreateCoordOpen(true)}
            onToggleStatus={handleToggleCoordinator}
          />
        )}

        {activeTab === "transactions" && (
          <AdminTransactionsTab
            txData={txData}
            txStatus={txStatus}
            txPage={txPage}
            onStatusChange={(st) => {
              setTxPage(0);
              setTxStatus(st);
            }}
            onPageChange={setTxPage}
          />
        )}

        {activeTab === "audit-logs" && (
          <AdminAuditLogsTab
            auditData={auditData}
            auditEntity={auditEntity}
            auditPage={auditPage}
            onEntityChange={(ent) => {
              setAuditPage(0);
              setAuditEntity(ent);
            }}
            onPageChange={setAuditPage}
          />
        )}

        {activeTab === "configs" && (
          <AdminConfigsTab
            configs={configs}
            serverConfigKeys={serverConfigKeys}
            t14Fallback={t14Fallback}
            submitting={submitting}
            onConfigChange={(key, value) => setConfigs((prev) => ({ ...prev, [key]: value }))}
            onSubmit={handleSaveConfigs}
          />
        )}
      </div>

      <RejectAppealModal
        appeal={rejectingAppeal}
        note={rejectNote}
        onNoteChange={setRejectNote}
        submitting={submitting}
        onClose={() => setRejectingAppeal(null)}
        onSubmit={(e) => {
          e.preventDefault();
          if (rejectingAppeal) {
            handleReviewAppeal(rejectingAppeal, "REJECT", rejectNote);
          }
        }}
      />

      <CreateCoordinatorModal
        open={createCoordOpen}
        email={coordEmail}
        onEmailChange={setCoordEmail}
        fullName={coordName}
        onFullNameChange={setCoordName}
        password={coordPassword}
        onPasswordChange={setCoordPassword}
        submitting={submitting}
        onClose={() => setCreateCoordOpen(false)}
        onSubmit={handleCreateCoordinator}
      />
    </OpsShell>
  );
}
