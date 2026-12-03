"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  History,
  MapPin,
  QrCode,
  X,
} from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/layout/OpsShell";
import { LiveFleetPanel } from "@/components/ops/LiveFleetPanel";
import { CancelTripModal } from "@/components/coordinator/CancelTripModal";
import { CoordinatorFilterBar } from "@/components/coordinator/CoordinatorFilterBar";
import { CoordinatorKpiCards } from "@/components/coordinator/CoordinatorKpiCards";
import { CoordinatorTripCard } from "@/components/coordinator/CoordinatorTripCard";
import { CreateTripModal } from "@/components/coordinator/CreateTripModal";
import { DemoReminderModal } from "@/components/coordinator/DemoReminderModal";
import { TripAuditEditDrawer } from "@/components/coordinator/TripAuditEditDrawer";
import { apiFetch, AuthUser } from "@/lib/api";
import { formatTimeVN, todayIsoVN } from "@/lib/format";
import {
  createDemoTrips,
  DEMO_COORDINATOR_USER,
  DEMO_LOCATIONS,
  isBackendOfflineError,
} from "@/lib/opsMockData";
import type {
  CoordinatorCatalogResponse,
  CoordinatorCatalogRoute,
  CoordinatorCatalogVehicle,
  CoordinatorDirectionFilter,
  CoordinatorKpis,
  CoordinatorTrip,
  CoordinatorView,
  HistoryStatusFilter,
  LocationItem,
  StatusFilter,
} from "@/types/coordinator";

const PAGE_SIZE = 10;

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(d)
    .replace(" ", "T");
}

function toOffsetIsoVN(localDateTime: string): string {
  if (!localDateTime) return new Date().toISOString();
  return localDateTime.length === 16 ? `${localDateTime}:00+07:00` : `${localDateTime}+07:00`;
}

export default function CoordinatorPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);

  const [viewMode, setViewMode] = useState<CoordinatorView>(() => {
    if (typeof window !== "undefined") {
      const v = new URLSearchParams(window.location.search).get("view");
      if (v === "boarding" || v === "live-map" || v === "history") return v;
    }
    return "manage";
  });

  const [dateFilter, setDateFilter] = useState(() => todayIsoVN());
  const [searchQuery, setSearchQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState<CoordinatorDirectionFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [historyFilter, setHistoryFilter] = useState<HistoryStatusFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);

  const [locations, setLocations] = useState<LocationItem[]>(DEMO_LOCATIONS);
  const [catalogRoutes, setCatalogRoutes] = useState<CoordinatorCatalogRoute[]>([]);
  const [catalogVehicles, setCatalogVehicles] = useState<CoordinatorCatalogVehicle[]>([]);
  const [assignedVehicleIds, setAssignedVehicleIds] = useState<string[]>([]);

  const [trips, setTrips] = useState<CoordinatorTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const [selectedTripId, setSelectedTripId] = useState<string>("");
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [editOriginId, setEditOriginId] = useState("");
  const [editDestId, setEditDestId] = useState("");
  const [editVehicleId, setEditVehicleId] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editCapacity, setEditCapacity] = useState(29);
  const [editReason, setEditReason] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [newRouteId, setNewRouteId] = useState("");
  const [newVehicleId, setNewVehicleId] = useState("");
  const [newOriginId, setNewOriginId] = useState("");
  const [newDestId, setNewDestId] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newCapacity, setNewCapacity] = useState(29);

  const [cancelTrip, setCancelTrip] = useState<CoordinatorTrip | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoTripId, setDemoTripId] = useState("");
  const [demoReminderType, setDemoReminderType] = useState<"WAITLIST_WARN_60" | "REMINDER_30">(
    "WAITLIST_WARN_60",
  );

  const loadCatalog = useCallback(async () => {
    try {
      const cat = await apiFetch<CoordinatorCatalogResponse>("/api/coordinator/catalog");
      setCatalogRoutes(cat.routes ?? []);
      setCatalogVehicles(cat.assignedVehicles ?? cat.vehicles ?? []);
      setAssignedVehicleIds(cat.assignedVehicleIds ?? []);
    } catch {
      // Non-fatal in offline demo mode
    }
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    let fallbackUsed = false;
    let locList: LocationItem[] = [];

    try {
      const locRes = await apiFetch<LocationItem[] | { locations: LocationItem[] }>(
        "/api/locations",
      );
      locList = Array.isArray(locRes) ? locRes : locRes.locations ?? [];
    } catch {
      fallbackUsed = true;
      locList = DEMO_LOCATIONS;
    }

    try {
      const qs = new URLSearchParams({ date: dateFilter });
      const tripRes = await apiFetch<{ trips: CoordinatorTrip[] }>(
        `/api/coordinator/trips?${qs.toString()}`,
      );
      const list = tripRes.trips ?? [];
      setTrips(list);

      const mergedMap = new Map<string, LocationItem>();
      locList.forEach((loc) => mergedMap.set(loc.id, loc));
      list.forEach((t) => {
        if (t.origin?.id && !mergedMap.has(t.origin.id)) {
          mergedMap.set(t.origin.id, {
            id: t.origin.id,
            name: t.origin.name,
            kind: t.origin.kind ?? "PICKUP_POINT",
            active: true,
          });
        }
        if (t.destination?.id && !mergedMap.has(t.destination.id)) {
          mergedMap.set(t.destination.id, {
            id: t.destination.id,
            name: t.destination.name,
            kind: t.destination.kind ?? "CAMPUS",
            active: true,
          });
        }
      });
      setLocations(Array.from(mergedMap.values()));
    } catch {
      fallbackUsed = true;
      setLocations(locList.length > 0 ? locList : DEMO_LOCATIONS);
      const demo = createDemoTrips();
      setTrips(demo);
    } finally {
      setDemoMode(fallbackUsed);
      setLoading(false);
    }
  }, [dateFilter]);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "COORDINATOR") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/trips");
          return;
        }
        setUser(u);
      })
      .catch((err) => {
        if (isBackendOfflineError(err)) {
          setDemoMode(true);
          setUser(DEMO_COORDINATOR_USER);
        } else {
          router.replace("/login");
        }
      });
  }, [router]);

  useEffect(() => {
    if (!user) return;
    void loadCatalog();
    void loadData();
  }, [user, loadCatalog, loadData]);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? null,
    [trips, selectedTripId],
  );

  useEffect(() => {
    if (!selectedTrip) return;
    setEditOriginId(selectedTrip.origin.id);
    setEditDestId(selectedTrip.destination.id);
    setEditVehicleId(selectedTrip.vehicleId ?? "");
    setEditTime(toLocalDateTimeInput(selectedTrip.departureTime));
    setEditCapacity(selectedTrip.capacity);
    setEditReason("");
  }, [selectedTrip]);

  const activeLocations = useMemo(
    () =>
      locations
        .filter((l) => l.active !== false)
        .sort((a, b) => a.name.localeCompare(b.name, "vi")),
    [locations],
  );

  const assignedVehicleCodes = useMemo(
    () => catalogVehicles.map((v) => v.vehicleCode),
    [catalogVehicles],
  );
  const assignedVehicleLabels = useMemo(
    () => catalogVehicles.map((v) => `Xe ${v.vehicleCode} (${v.licensePlate})`),
    [catalogVehicles],
  );

  const scopedTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trips.filter((t) => {
      const destIsCampus =
        t.destination.kind === "CAMPUS" || t.destination.name.toLowerCase().includes("fptu");
      const originIsCampus =
        t.origin.kind === "CAMPUS" || t.origin.name.toLowerCase().includes("fptu");
      if (directionFilter === "TO_CAMPUS" && !destIsCampus) return false;
      if (directionFilter === "FROM_CAMPUS" && !originIsCampus) return false;

      if (q) {
        const hay = [
          formatTimeVN(t.departureTime),
          t.origin.name,
          t.destination.name,
          t.routeCode ?? "",
          t.routeName ?? "",
          t.vehicleCode ? `xe ${t.vehicleCode}` : "",
          t.licensePlate ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trips, directionFilter, searchQuery]);

  const filteredTrips = useMemo(() => {
    const nowMs = Date.now();
    const getPriority = (t: CoordinatorTrip): number => {
      if (t.status === "OPEN") {
        const diffMins = (new Date(t.departureTime).getTime() - nowMs) / 60000;
        if (t.boardingOpenedAt || (diffMins >= -60 && diffMins <= 15)) return 0; // Active boarding first
        if (diffMins > 15) return 1; // Upcoming trips next
        return 2; // Overdue OPEN waiting auto-depart
      }
      if (t.status === "DEPARTED") return 3;
      return 4; // CANCELLED last
    };

    return scopedTrips
      .filter((t) => {
        if (statusFilter === "BOARDING") {
          const diffMins = (new Date(t.departureTime).getTime() - nowMs) / 60000;
          return t.status === "OPEN" && (Boolean(t.boardingOpenedAt) || (diffMins >= -60 && diffMins <= 15));
        }
        if (statusFilter === "OPEN") return t.status === "OPEN";
        if (statusFilter === "DEPARTED") return t.status === "DEPARTED";
        if (statusFilter === "CANCELLED") return t.status === "CANCELLED";
        return true;
      })
      .sort((a, b) => {
        const pa = getPriority(a);
        const pb = getPriority(b);
        if (pa !== pb) return pa - pb;
        const ta = new Date(a.departureTime).getTime();
        const tb = new Date(b.departureTime).getTime();
        // Departed/cancelled: most recent first; active/upcoming: earliest first
        return pa >= 3 ? tb - ta : ta - tb;
      });
  }, [scopedTrips, statusFilter]);

  const historyTrips = useMemo(() => {
    return scopedTrips.filter((t) => {
      if (t.status !== "DEPARTED" && t.status !== "CANCELLED") return false;
      if (historyFilter === "DEPARTED") return t.status === "DEPARTED";
      if (historyFilter === "CANCELLED") return t.status === "CANCELLED";
      return true;
    });
  }, [scopedTrips, historyFilter]);

  const boardingQueueTrips = useMemo(() => {
    return filteredTrips.filter((t) => t.status === "OPEN");
  }, [filteredTrips]);

  const displayedTrips =
    viewMode === "history"
      ? historyTrips
      : viewMode === "boarding"
        ? boardingQueueTrips
        : filteredTrips;
  const totalPages = Math.max(1, Math.ceil(displayedTrips.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTrips = displayedTrips.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setCurrentPage(1);
  }, [dateFilter, searchQuery, directionFilter, statusFilter, historyFilter, viewMode]);

  const kpis: CoordinatorKpis = useMemo(() => {
    const totalTrips = scopedTrips.length;
    const confirmedSum = scopedTrips.reduce((acc, t) => acc + t.confirmedCount, 0);
    const capacitySum = scopedTrips.reduce((acc, t) => acc + t.capacity, 0);
    const waitlistSum = scopedTrips.reduce((acc, t) => acc + t.waitlistCount, 0);
    const departedCount = scopedTrips.filter((t) => t.status === "DEPARTED").length;
    const openCount = scopedTrips.filter((t) => t.status === "OPEN").length;
    const nowMs = Date.now();
    const boardingCount = scopedTrips.filter((t) => {
      if (t.status !== "OPEN") return false;
      const diffMins = (new Date(t.departureTime).getTime() - nowMs) / 60000;
      return Boolean(t.boardingOpenedAt) || (diffMins >= -60 && diffMins <= 15);
    }).length;
    const cancelledCount = scopedTrips.filter((t) => t.status === "CANCELLED").length;
    return {
      totalTrips,
      confirmedSum,
      capacitySum,
      waitlistSum,
      departedCount,
      openCount,
      boardingCount,
      cancelledCount,
    };
  }, [scopedTrips]);

  const firstBoardingTripId = useMemo(() => {
    return (
      scopedTrips.find((t) => t.status === "OPEN" && t.boardingOpenedAt)?.id ??
      scopedTrips.find((t) => t.status === "OPEN")?.id ??
      trips.find((t) => t.status === "OPEN")?.id ??
      trips[0]?.id ??
      "demo-trip-0700"
    );
  }, [scopedTrips, trips]);

  function openCreateModal() {
    const defaultRoute = catalogRoutes[0] ?? null;
    const defaultVehicle = catalogVehicles[0] ?? null;
    setNewRouteId(defaultRoute?.id ?? "");
    setNewVehicleId(defaultVehicle?.id ?? "");
    setNewOriginId(defaultRoute?.originId ?? activeLocations[0]?.id ?? "");
    setNewDestId(
      defaultRoute?.destinationId ??
        activeLocations.find((l) => l.kind === "CAMPUS")?.id ??
        activeLocations[1]?.id ??
        "",
    );
    setNewTime(`${dateFilter}T09:00`);
    setNewCapacity(defaultVehicle?.capacity ?? 29);
    setCreateOpen(true);
  }

  function handleSelectRouteInCreate(routeIdVal: string) {
    setNewRouteId(routeIdVal);
    const found = catalogRoutes.find((r) => r.id === routeIdVal);
    if (found) {
      if (found.originId) setNewOriginId(found.originId);
      if (found.destinationId) setNewDestId(found.destinationId);
    }
  }

  function handleSelectVehicleInCreate(vehicleIdVal: string) {
    setNewVehicleId(vehicleIdVal);
    const found = catalogVehicles.find((v) => v.id === vehicleIdVal);
    if (found) {
      setNewCapacity(found.capacity);
    }
  }

  async function handleCreateTrip(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!newRouteId && (!newOriginId || !newDestId || newOriginId === newDestId)) {
      setBanner({ kind: "error", text: "Điểm xuất phát và điểm đến phải khác nhau." });
      return;
    }
    const departureIso = toOffsetIsoVN(newTime);
    if (new Date(departureIso) <= new Date() && !demoMode) {
      setBanner({ kind: "error", text: "Giờ khởi hành phải ở tương lai." });
      return;
    }
    if (newCapacity < 1 || newCapacity > 100) {
      setBanner({ kind: "error", text: "Sức chứa phải từ 1 đến 100 ghế." });
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch("/api/trips", {
        method: "POST",
        body: JSON.stringify({
          routeId: newRouteId || null,
          vehicleId: newVehicleId || null,
          originId: newRouteId ? null : newOriginId,
          destinationId: newRouteId ? null : newDestId,
          departureTime: departureIso,
          capacity: newCapacity,
        }),
      });
      setCreateOpen(false);
      setBanner({ kind: "success", text: "Đã tạo chuyến mới và ghi Audit Log." });
      await loadData();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Tạo chuyến thất bại",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTrip) return;
    setBanner(null);

    const hasBoarded = (selectedTrip.boardedCount ?? 0) > 0;
    if (!hasBoarded && (!editOriginId || !editDestId || editOriginId === editDestId)) {
      setBanner({ kind: "error", text: "Điểm xuất phát và điểm đến phải khác nhau." });
      return;
    }

    const trimmedReason = editReason.trim();
    if (trimmedReason.length < 5 || trimmedReason.length > 500) {
      setBanner({ kind: "error", text: "Vui lòng nhập lý do chỉnh sửa từ 5 đến 500 ký tự." });
      return;
    }
    const occupiedCount = Math.max(selectedTrip.confirmedCount, selectedTrip.boardedCount ?? 0);
    if (!hasBoarded && editCapacity < occupiedCount) {
      setBanner({
        kind: "error",
        text: `Đã có ${occupiedCount} vé xác nhận/lên xe, không thể giảm sức chứa xuống dưới ${occupiedCount}.`,
      });
      return;
    }

    setSubmitting(true);
    const departureIso = toOffsetIsoVN(editTime);
    const body = hasBoarded
      ? {
          departureTime: departureIso,
          vehicleId: editVehicleId || null,
          reason: trimmedReason,
        }
      : {
          originId: editOriginId,
          destinationId: editDestId,
          vehicleId: editVehicleId || null,
          departureTime: departureIso,
          capacity: editCapacity,
          reason: trimmedReason,
        };

    try {
      await apiFetch(`/api/trips/${selectedTrip.id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setEditReason("");
      setEditDrawerOpen(false);
      setBanner({
        kind: "success",
        text: "Đã cập nhật chuyến, đôn hàng chờ (nếu tăng ghế) & ghi Audit Log.",
      });
      await loadData();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Cập nhật chuyến thất bại",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTrip) return;
    const reason = cancelReason.trim();
    if (reason.length < 5 || reason.length > 500) {
      setBanner({ kind: "error", text: "Vui lòng nhập lý do hủy chuyến (5–500 ký tự)." });
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch(`/api/trips/${cancelTrip.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setCancelTrip(null);
      setCancelReason("");
      setBanner({
        kind: "success",
        text: "Đã hủy chuyến, hoàn vé không tính vi phạm & thông báo sinh viên.",
      });
      await loadData();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Hủy chuyến thất bại",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateBackupTrip(parentTrip: CoordinatorTrip) {
    setBanner(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${parentTrip.id}/backup`, { method: "POST" });
      setBanner({
        kind: "success",
        text: `Đã tạo chuyến tăng cường từ ${formatTimeVN(parentTrip.departureTime)} & tự động chuyển sinh viên chờ.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Tạo chuyến tăng cường thất bại",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTriggerDemoReminders(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSubmitting(true);
    try {
      const targetId = demoTripId || firstBoardingTripId;
      await apiFetch("/api/demo/trigger-reminders", {
        method: "POST",
        body: JSON.stringify({ tripId: targetId, type: demoReminderType }),
      });
      setDemoModalOpen(false);
      setBanner({
        kind: "success",
        text: `Đã gửi thông báo nhắc lịch (${demoReminderType === "WAITLIST_WARN_60" ? "trước 60p" : "trước 30p"}).`,
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Không thể gửi giả lập nhắc lịch.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  function handleSelectTripForEdit(tripId: string) {
    setSelectedTripId(tripId);
    setEditDrawerOpen(true);
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6 text-sm text-slate-500">
        Đang tải bảng điều phối...
      </main>
    );
  }

  function switchView(nextView: CoordinatorView) {
    setViewMode(nextView);
    if (typeof window !== "undefined") {
      const nextUrl = nextView === "manage" ? "/coordinator" : `/coordinator?view=${nextView}`;
      window.history.replaceState(null, "", nextUrl);
    }
  }

  const navItems: OpsNavItem[] = [
    {
      key: "trips",
      label: "Quản lý chuyến",
      icon: ClipboardList,
      active: viewMode === "manage",
      onClick: () => switchView("manage"),
    },
    {
      key: "live-map",
      label: "Bản đồ Live Fleet",
      icon: MapPin,
      active: viewMode === "live-map",
      onClick: () => switchView("live-map"),
    },
    {
      key: "boarding",
      label: "Điểm danh",
      icon: QrCode,
      active: viewMode === "boarding",
      badge: kpis.boardingCount > 0 ? kpis.boardingCount : undefined,
      onClick: () => switchView("boarding"),
    },
    {
      key: "history",
      label: "Lịch sử vận hành",
      icon: History,
      active: viewMode === "history",
      onClick: () => {
        switchView("history");
        setHistoryFilter("ALL");
      },
    },
  ];

  const pageMeta =
    viewMode === "live-map"
      ? {
          crumb: "Bản đồ Live Fleet",
          title: "Bản đồ đội xe trực tuyến",
        }
      : viewMode === "boarding"
        ? {
            crumb: "Điểm danh",
            title: "Chọn chuyến để điểm danh",
          }
        : viewMode === "history"
          ? {
              crumb: "Lịch sử vận hành",
              title: "Lịch sử vận hành chuyến xe",
            }
          : {
              crumb: "Quản lý chuyến",
              title: "Điều phối chuyến xe F-BUS",
            };

  return (
    <OpsShell
      user={user}
      roleLabel="CAMPUS TRANSIT"
      navItems={navItems}
      breadcrumb={["F-BUS Transit", "Điều phối viên", pageMeta.crumb]}
      title={pageMeta.title}
      statusWidget={
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <span>Ca trực ĐPV</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            {assignedVehicleLabels.length > 0
              ? assignedVehicleLabels[0]
              : "Chưa phân công xe"}{" "}
            | <strong className="text-[#0F172A]">{kpis.totalTrips} chuyến</strong>
          </p>
        </div>
      }
    >
      <div className="space-y-5">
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

        {viewMode === "live-map" ? (
          <LiveFleetPanel allowDepartStop allowedVehicleCodes={assignedVehicleCodes} />
        ) : (
          <>
            {viewMode === "manage" && <CoordinatorKpiCards kpis={kpis} />}

            {viewMode !== "boarding" && (
              <CoordinatorFilterBar
                viewMode={viewMode}
                dateFilter={dateFilter}
                onDateChange={setDateFilter}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                directionFilter={directionFilter}
                onDirectionChange={setDirectionFilter}
                statusFilter={statusFilter}
                onStatusFilterChange={setStatusFilter}
                historyFilter={historyFilter}
                onHistoryFilterChange={setHistoryFilter}
                kpis={kpis}
                assignedVehicleLabels={assignedVehicleLabels}
              />
            )}

            {viewMode === "boarding" && (
              <div className="fbus-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs text-slate-600">
                <span>
                  Chuyến đang trong khung điểm danh (<strong className="text-[#EA580C]">T-15p → T+60p</strong>) được ưu tiên lên đầu. Chọn một chuyến để mở máy quét QR.
                </span>
                <span className="font-mono font-bold text-[#0F172A]">
                  {boardingQueueTrips.length} chuyến đang mở hôm nay
                </span>
              </div>
            )}

            <div className="space-y-3">
              {loading ? (
                <div className="fbus-card rounded-2xl p-8 text-center text-sm text-slate-500">
                  Đang tải danh sách chuyến xe...
                </div>
              ) : displayedTrips.length === 0 ? (
                <div className="fbus-card rounded-2xl p-8 text-center text-sm text-slate-500">
                  {assignedVehicleIds.length === 0
                    ? "Tài khoản này chưa được Admin phân công xe phụ trách. Liên hệ Admin vào /admin → Điều phối viên → Phân công xe."
                    : viewMode === "history"
                      ? "Chưa có chuyến đã xuất bến hoặc đã hủy trong ngày đã chọn."
                      : "Không có chuyến nào phù hợp bộ lọc hiện tại."}
                </div>
              ) : (
                <>
                  {paginatedTrips.map((trip) => (
                    <CoordinatorTripCard
                      key={trip.id}
                      trip={trip}
                      submitting={submitting}
                      onCreateBackup={handleCreateBackupTrip}
                      onRequestCancel={(t) => {
                        setCancelTrip(t);
                        setCancelReason("");
                      }}
                    />
                  ))}

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between gap-2 pt-2">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        ← Trang trước
                      </button>
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        Trang {safePage} / {totalPages} ({displayedTrips.length} chuyến)
                      </span>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Trang sau →
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>

      <TripAuditEditDrawer
        open={editDrawerOpen}
        selectedTrip={selectedTrip}
        activeLocations={activeLocations}
        vehicles={catalogVehicles}
        editOriginId={editOriginId}
        onEditOriginChange={setEditOriginId}
        editDestId={editDestId}
        onEditDestChange={setEditDestId}
        editVehicleId={editVehicleId}
        onEditVehicleChange={(val) => {
          setEditVehicleId(val);
          const v = catalogVehicles.find((item) => item.id === val);
          if (v && (selectedTrip?.boardedCount ?? 0) === 0) {
            setEditCapacity(v.capacity);
          }
        }}
        editTime={editTime}
        onEditTimeChange={setEditTime}
        editCapacity={editCapacity}
        onEditCapacityChange={setEditCapacity}
        editReason={editReason}
        onEditReasonChange={setEditReason}
        submitting={submitting}
        onClose={() => setEditDrawerOpen(false)}
        onSubmit={handleSaveEdit}
      />

      <CreateTripModal
        open={createOpen}
        routes={catalogRoutes}
        vehicles={catalogVehicles}
        activeLocations={activeLocations}
        routeId={newRouteId}
        onRouteChange={handleSelectRouteInCreate}
        vehicleId={newVehicleId}
        onVehicleChange={handleSelectVehicleInCreate}
        originId={newOriginId}
        onOriginChange={setNewOriginId}
        destId={newDestId}
        onDestChange={setNewDestId}
        time={newTime}
        onTimeChange={setNewTime}
        capacity={newCapacity}
        onCapacityChange={setNewCapacity}
        submitting={submitting}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateTrip}
      />

      <CancelTripModal
        trip={cancelTrip}
        reason={cancelReason}
        onReasonChange={setCancelReason}
        submitting={submitting}
        onClose={() => setCancelTrip(null)}
        onSubmit={handleConfirmCancel}
      />

      <DemoReminderModal
        open={demoModalOpen}
        trips={trips}
        tripId={demoTripId}
        onTripIdChange={setDemoTripId}
        reminderType={demoReminderType}
        onReminderTypeChange={setDemoReminderType}
        submitting={submitting}
        onClose={() => setDemoModalOpen(false)}
        onSubmit={handleTriggerDemoReminders}
      />
    </OpsShell>
  );
}
