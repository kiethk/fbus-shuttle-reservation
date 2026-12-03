"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Bus,
  CheckCircle2,
  History,
  LayoutDashboard,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/layout/OpsShell";
import {
  NotificationInbox,
  type NotificationContextAction,
} from "@/components/notifications/NotificationInbox";
import { AdminAppealsTab } from "@/components/admin/AdminAppealsTab";
import { AdminAuditLogsTab } from "@/components/admin/AdminAuditLogsTab";
import { AdminConfigsTab } from "@/components/admin/AdminConfigsTab";
import {
  AdminCoordinatorsTab,
  type AdminCoordinatorItem,
} from "@/components/admin/AdminCoordinatorsTab";
import { AdminStatsSection } from "@/components/admin/AdminStatsSection";
import { AdminTransactionsTab } from "@/components/admin/AdminTransactionsTab";
import { AdminTripsTab } from "@/components/admin/AdminTripsTab";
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
import type { NotificationItem, NotificationPageResponse } from "@/types/student";

const VALID_TABS: AdminTab[] = [
  "overview",
  "trips",
  "coordinators",
  "finance",
  "governance",
  "notifications",
];

const TAB_META: Record<AdminTab, { title: string; crumb: string }> = {
  overview: { title: "Tổng quan & Đội xe trực tuyến", crumb: "Tổng quan" },
  trips: { title: "Lịch chuyến & Điểm dừng", crumb: "Lịch chuyến" },
  coordinators: { title: "Điều phối viên & Phân công xe", crumb: "Điều phối viên" },
  finance: { title: "Tài chính & Giao dịch vé", crumb: "Tài chính" },
  governance: { title: "Khiếu nại, Cấu hình & Nhật ký", crumb: "Khiếu nại & Cài đặt" },
  notifications: { title: "Trung tâm Thông báo", crumb: "Thông báo" },
};

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [govSubTab, setGovSubTab] = useState<"appeals" | "configs" | "audit">("appeals");

  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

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

  const [coordinators, setCoordinators] = useState<AdminCoordinatorItem[]>([]);
  const [createCoordOpen, setCreateCoordOpen] = useState(false);
  const [coordEmail, setCoordEmail] = useState("");
  const [coordName, setCoordName] = useState("");
  const [coordPassword, setCoordPassword] = useState("");

  const [txStatus, setTxStatus] = useState<string>("");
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
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);

  const loadUnreadNotifications = useCallback(async () => {
    try {
      const res = await apiFetch<NotificationPageResponse>("/api/notifications?page=1&limit=20");
      const list = res.items ?? [];
      setUnreadNotifCount(list.filter((n) => !Boolean(n.isRead ?? n.read ?? false)).length);
    } catch {
      // Keep existing count on transient network error
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = new URLSearchParams(window.location.search).get("tab");
    if (raw && VALID_TABS.includes(raw as AdminTab)) {
      setActiveTab(raw as AdminTab);
    }
  }, []);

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
      const list = await apiFetch<AdminCoordinatorItem[]>("/api/admin/coordinators");
      setCoordinators(list);
    } catch (err) {
      if (isBackendOfflineError(err)) {
        setDemoMode(true);
        setCoordinators(DEMO_ADMIN_COORDINATORS);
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

  const loadDirectoryModules = useCallback(async () => {
    try {
      const locRes = await apiFetch<LocationItem[] | { locations: LocationItem[] }>(
        "/api/admin/locations",
      );
      const list = Array.isArray(locRes) ? locRes : locRes.locations ?? [];
      if (list.length > 0) setLocations(list);
    } catch {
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
      // keep defaults
    }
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
    void loadStats();
    void loadStrikes();
    void loadCoordinators();
    void loadDirectoryModules();
    void loadUnreadNotifications();
  }, [user, loadStats, loadStrikes, loadCoordinators, loadDirectoryModules, loadUnreadNotifications]);

  useEffect(() => {
    if (!user) return;
    const onNotifUpdated = () => void loadUnreadNotifications();
    window.addEventListener("fbus:notifications-updated", onNotifUpdated);
    return () => window.removeEventListener("fbus:notifications-updated", onNotifUpdated);
  }, [user, loadUnreadNotifications]);

  useEffect(() => {
    if (!user) return;
    void loadAppeals();
  }, [user, loadAppeals]);

  useEffect(() => {
    if (!user) return;
    void loadTransactions();
  }, [user, loadTransactions]);

  useEffect(() => {
    if (!user) return;
    void loadAuditLogs();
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

  function switchTab(nextTab: AdminTab) {
    setActiveTab(nextTab);
    if (typeof window !== "undefined") {
      const nextUrl = nextTab === "overview" ? "/admin" : `/admin?tab=${nextTab}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }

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
            ? `Đã duyệt mở khóa cho ${appeal.fullName}.`
            : `Đã từ chối đơn của ${appeal.fullName} và gửi thông báo lý do.`,
      });
      await Promise.all([loadAppeals(), loadStrikes(), loadStats(), loadAuditLogs()]);
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Xử lý đơn mở khóa thất bại.",
      });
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
        body: JSON.stringify({ reason: reason || "Admin mở khóa thủ công" }),
      });
      setBanner({
        kind: "success",
        text: `Đã mở khóa và đặt lại vi phạm về 0 cho ${student.fullName}.`,
      });
      await Promise.all([loadStrikes(), loadStats(), loadAuditLogs()]);
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Mở khóa thất bại.",
      });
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
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Tạo Điều phối viên thất bại.",
      });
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
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Cập nhật trạng thái ĐPV thất bại.",
      });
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
        setBanner({ kind: "success", text: `Đã cập nhật điểm dừng "${payload.name}".` });
      } else {
        await apiFetch<LocationItem>("/api/admin/locations", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setBanner({ kind: "success", text: `Đã thêm điểm dừng "${payload.name}".` });
      }
      resetLocationForm();
      await loadDirectoryModules();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Lưu điểm dừng thất bại.",
      });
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
      await loadDirectoryModules();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Cập nhật điểm dừng thất bại.",
      });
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
          text: `Giá trị cấu hình "${key}" phải là số nguyên dương.`,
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
      setBanner({ kind: "success", text: "Đã lưu cấu hình vận hành và ghi nhật ký hệ thống." });
      await loadAuditLogs();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Lưu cấu hình thất bại.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-sm text-slate-500">
        Đang tải bảng quản trị F-BUS...
      </main>
    );
  }

  const navItems: OpsNavItem[] = [
    {
      key: "overview",
      label: "Tổng quan & Live Fleet",
      icon: LayoutDashboard,
      active: activeTab === "overview",
      onClick: () => switchTab("overview"),
    },
    {
      key: "trips",
      label: "Lịch chuyến",
      icon: Bus,
      active: activeTab === "trips",
      onClick: () => switchTab("trips"),
    },
    {
      key: "coordinators",
      label: "Điều phối viên & Xe",
      icon: Users,
      active: activeTab === "coordinators",
      onClick: () => switchTab("coordinators"),
    },
    {
      key: "finance",
      label: "Tài chính & Vé",
      icon: Receipt,
      active: activeTab === "finance",
      onClick: () => switchTab("finance"),
    },
    {
      key: "governance",
      label: "Khiếu nại & Cài đặt",
      icon: ShieldCheck,
      active: activeTab === "governance",
      badge: stats.pendingAppealsCount > 0 ? stats.pendingAppealsCount : undefined,
      onClick: () => switchTab("governance"),
    },
    {
      key: "notifications",
      label: "Thông báo",
      icon: Bell,
      active: activeTab === "notifications",
      badge: unreadNotifCount > 0 ? unreadNotifCount : undefined,
      onClick: () => switchTab("notifications"),
    },
  ];

  function resolveAdminNotificationAction(item: NotificationItem): NotificationContextAction | null {
    const type = (item.type || "").toUpperCase();
    if (type.includes("APPEAL") || type.includes("STRIKE")) {
      return {
        label: "Xem Khiếu nại",
        onClick: () => {
          setGovSubTab("appeals");
          switchTab("governance");
        },
      };
    }
    if (type.includes("PASS") || type.includes("PAYMENT") || type.includes("WALLET")) {
      return {
        label: "Xem Tài chính",
        onClick: () => switchTab("finance"),
      };
    }
    if (item.tripId || type.includes("TRIP") || type.includes("BACKUP")) {
      return {
        label: "Xem Lịch chuyến",
        onClick: () => switchTab("trips"),
      };
    }
    return null;
  }

  const pageMeta = TAB_META[activeTab];

  return (
    <OpsShell
      user={user}
      roleLabel="SYSTEM ADMIN"
      navItems={navItems}
      breadcrumb={["F-BUS Transit", "Quản trị", pageMeta.crumb]}
      title={pageMeta.title}
      hideSidebarNotifications
      onMobileNotificationsClick={() => switchTab("notifications")}
      mobileUnreadCount={unreadNotifCount}
      statusWidget={
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#0F172A]">
            <span>Vận hành hôm nay</span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            <strong className="text-[#0F172A]">{stats.activePassesCount}</strong> thẻ hoạt động |{" "}
            <strong className={stats.pendingAppealsCount > 0 ? "text-rose-600" : "text-[#0F172A]"}>
              {stats.pendingAppealsCount}
            </strong>{" "}
            đơn chờ
          </p>
        </div>
      }
    >
      <div className="space-y-5">
        {demoMode && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
            Đang xem ở chế độ dữ liệu mẫu vì máy chủ chưa phản hồi.
          </div>
        )}

        {banner && (
          <div
            role="alert"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              banner.kind === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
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
              className="cursor-pointer rounded-lg p-1 hover:bg-black/5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeTab === "overview" && (
          <AdminStatsSection
            stats={stats}
            avgFillRate={avgFillRate}
            onNavigateTab={switchTab}
          />
        )}

        {activeTab === "trips" && (
          <AdminTripsTab
            locations={locations}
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
            onSubmitLocation={handleSubmitLocation}
            onStartEditLocation={handleStartEditLocation}
            onCancelEditLocation={resetLocationForm}
            onToggleLocation={handleToggleLocation}
            onBanner={setBanner}
            onRefreshStats={() => void loadStats()}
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

        {activeTab === "finance" && (
          <AdminTransactionsTab
            txData={txData}
            txStatus={txStatus}
            txPage={txPage}
            totalRevenuePaid={stats.totalRevenuePaid}
            activePassesCount={stats.activePassesCount}
            onStatusChange={(st) => {
              setTxPage(0);
              setTxStatus(st);
            }}
            onPageChange={setTxPage}
          />
        )}

        {activeTab === "governance" && (
          <div className="space-y-5">
            <div
              role="tablist"
              className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs font-semibold"
            >
              <button
                type="button"
                role="tab"
                aria-selected={govSubTab === "appeals"}
                onClick={() => setGovSubTab("appeals")}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
                  govSubTab === "appeals"
                    ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>Đơn mở khóa & Vi phạm</span>
                {stats.pendingAppealsCount > 0 && (
                  <span className="rounded-full bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                    {stats.pendingAppealsCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={govSubTab === "configs"}
                onClick={() => setGovSubTab("configs")}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
                  govSubTab === "configs"
                    ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                <Settings className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Cấu hình vận hành</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={govSubTab === "audit"}
                onClick={() => setGovSubTab("audit")}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
                  govSubTab === "audit"
                    ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                <History className="h-3.5 w-3.5 text-slate-600" />
                <span>Nhật ký hệ thống</span>
              </button>
            </div>

            {govSubTab === "appeals" && (
              <AdminAppealsTab
                filteredAppeals={filteredAppeals}
                appealSearch={appealSearch}
                onAppealSearchChange={setAppealSearch}
                appealStatus={appealStatus}
                onAppealStatusChange={setAppealStatus}
                strikes={strikes}
                submitting={submitting}
                onReviewAppeal={handleReviewAppeal}
                onStartReject={(a) => {
                  setRejectingAppeal(a);
                  setRejectNote("");
                }}
                onResetStrike={handleResetStrike}
              />
            )}

            {govSubTab === "configs" && (
              <AdminConfigsTab
                configs={configs}
                serverConfigKeys={serverConfigKeys}
                submitting={submitting}
                onConfigChange={(key, value) => setConfigs((prev) => ({ ...prev, [key]: value }))}
                onSubmit={handleSaveConfigs}
              />
            )}

            {govSubTab === "audit" && (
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
          </div>
        )}

        {activeTab === "notifications" && (
          <NotificationInbox contextResolver={resolveAdminNotificationAction} />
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
            void handleReviewAppeal(rejectingAppeal, "REJECT", rejectNote);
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
