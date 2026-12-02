"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  Bus,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit3,
  History,
  MapPin,
  Plus,
  QrCode,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { OpsNavItem, OpsShell } from "@/components/OpsShell";
import { LiveFleetPanel } from "@/components/ops/LiveFleetPanel";
import { apiFetch, AuthUser } from "@/lib/api";
import { formatTimeVN, todayIsoVN } from "@/lib/format";
import {
  CoordinatorTrip,
  createDemoTrips,
  DEMO_COORDINATOR_USER,
  DEMO_LOCATIONS,
  isBackendOfflineError,
  LocationItem,
} from "@/lib/opsMockData";

type CoordinatorView = "manage" | "live-map" | "history";
type StatusFilter = "ALL" | "OPEN" | "BOARDING" | "DEPARTED" | "CANCELLED";
type HistoryStatusFilter = "ALL" | "DEPARTED" | "CANCELLED";

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("sv-SE", {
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
  return parts;
}

function toOffsetIsoVN(localDateTime: string): string {
  if (!localDateTime) return new Date().toISOString();
  return localDateTime.length === 16 ? `${localDateTime}:00+07:00` : `${localDateTime}+07:00`;
}

export default function CoordinatorPage() {
  const router = useRouter();
  const editPanelRef = useRef<HTMLElement | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);

  const [viewMode, setViewMode] = useState<CoordinatorView>("manage");
  const [dateFilter, setDateFilter] = useState(() => todayIsoVN());
  const [originFilter, setOriginFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [historyFilter, setHistoryFilter] = useState<HistoryStatusFilter>("ALL");

  const [locations, setLocations] = useState<LocationItem[]>(DEMO_LOCATIONS);
  const [trips, setTrips] = useState<CoordinatorTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // Selected trip in right Audit Edit drawer
  const [selectedTripId, setSelectedTripId] = useState<string>("");
  const [editOriginId, setEditOriginId] = useState("");
  const [editDestId, setEditDestId] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editCapacity, setEditCapacity] = useState(30);
  const [editReason, setEditReason] = useState("");

  // Create Trip modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newOriginId, setNewOriginId] = useState("");
  const [newDestId, setNewDestId] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newCapacity, setNewCapacity] = useState(30);

  // Cancel Trip modal
  const [cancelTrip, setCancelTrip] = useState<CoordinatorTrip | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  // Demo reminder modal
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoTripId, setDemoTripId] = useState("");
  const [demoReminderType, setDemoReminderType] = useState<"WAITLIST_WARN_60" | "REMINDER_30">(
    "WAITLIST_WARN_60",
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    let fallbackUsed = false;
    let pickupList: LocationItem[] = [];

    try {
      const locRes = await apiFetch<LocationItem[] | { locations: LocationItem[] }>(
        "/api/locations",
      );
      pickupList = Array.isArray(locRes) ? locRes : locRes.locations ?? [];
    } catch {
      fallbackUsed = true;
      pickupList = DEMO_LOCATIONS;
    }

    try {
      const qs = new URLSearchParams({ date: dateFilter });
      if (originFilter) qs.set("origin_id", originFilter);
      const tripRes = await apiFetch<CoordinatorTrip[] | { trips: CoordinatorTrip[] }>(
        `/api/trips?${qs.toString()}`,
      );
      const list = Array.isArray(tripRes) ? tripRes : tripRes.trips ?? [];
      setTrips(list);
      setSelectedTripId((prev) =>
        prev && list.some((t) => t.id === prev) ? prev : list[0]?.id ?? "",
      );

      // Merge any destination CAMPUS locations from trips because GET /api/locations returns PICKUP_POINT only
      const mergedMap = new Map<string, LocationItem>();
      pickupList.forEach((loc) => mergedMap.set(loc.id, loc));
      list.forEach((t) => {
        if (t.destination?.id && !mergedMap.has(t.destination.id)) {
          mergedMap.set(t.destination.id, {
            id: t.destination.id,
            name: t.destination.name,
            kind: "CAMPUS",
            active: true,
          });
        }
      });
      if (!Array.from(mergedMap.values()).some((l) => l.kind === "CAMPUS")) {
        mergedMap.set("10000000-0000-0000-0000-000000000004", {
          id: "10000000-0000-0000-0000-000000000004",
          name: "FPTU Campus",
          kind: "CAMPUS",
          active: true,
        });
      }
      setLocations(Array.from(mergedMap.values()));
    } catch {
      fallbackUsed = true;
      setLocations(pickupList.length > 0 ? pickupList : DEMO_LOCATIONS);
      const demo = createDemoTrips();
      setTrips(demo);
      setSelectedTripId((prev) =>
        prev && demo.some((t) => t.id === prev) ? prev : demo[1]?.id ?? demo[0]?.id ?? "",
      );
    } finally {
      setDemoMode(fallbackUsed);
      setLoading(false);
    }
  }, [dateFilter, originFilter]);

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
    loadData();
  }, [user, loadData]);

  const selectedTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) ?? null,
    [trips, selectedTripId],
  );

  useEffect(() => {
    if (!selectedTrip) return;
    setEditOriginId(selectedTrip.origin.id);
    setEditDestId(selectedTrip.destination.id);
    setEditTime(toLocalDateTimeInput(selectedTrip.departureTime));
    setEditCapacity(selectedTrip.capacity);
    setEditReason("");
  }, [selectedTrip]);

  const pickupLocations = useMemo(
    () => locations.filter((l) => l.active && l.kind === "PICKUP_POINT"),
    [locations],
  );
  const activeLocations = useMemo(() => locations.filter((l) => l.active), [locations]);

  const filteredTrips = useMemo(() => {
    return trips.filter((t) => {
      if (originFilter && t.origin.id !== originFilter) return false;
      if (statusFilter === "BOARDING") return t.status === "OPEN" && Boolean(t.boardingOpenedAt);
      if (statusFilter === "OPEN") return t.status === "OPEN";
      if (statusFilter === "DEPARTED") return t.status === "DEPARTED";
      if (statusFilter === "CANCELLED") return t.status === "CANCELLED";
      return true;
    });
  }, [trips, originFilter, statusFilter]);

  const historyTrips = useMemo(() => {
    return trips.filter((t) => {
      if (t.status !== "DEPARTED" && t.status !== "CANCELLED") return false;
      if (originFilter && t.origin.id !== originFilter) return false;
      if (historyFilter === "DEPARTED") return t.status === "DEPARTED";
      if (historyFilter === "CANCELLED") return t.status === "CANCELLED";
      return true;
    });
  }, [trips, originFilter, historyFilter]);

  const displayedTrips = viewMode === "history" ? historyTrips : filteredTrips;

  const kpis = useMemo(() => {
    const totalTrips = trips.length;
    const confirmedSum = trips.reduce((acc, t) => acc + t.confirmedCount, 0);
    const capacitySum = trips.reduce((acc, t) => acc + t.capacity, 0);
    const waitlistSum = trips.reduce((acc, t) => acc + t.waitlistCount, 0);
    const departedCount = trips.filter((t) => t.status === "DEPARTED").length;
    const openCount = trips.filter((t) => t.status === "OPEN").length;
    const boardingCount = trips.filter((t) => t.status === "OPEN" && t.boardingOpenedAt).length;
    const cancelledCount = trips.filter((t) => t.status === "CANCELLED").length;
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
  }, [trips]);

  const firstBoardingTripId = useMemo(() => {
    return (
      trips.find((t) => t.status === "OPEN" && t.boardingOpenedAt)?.id ??
      trips.find((t) => t.status === "OPEN")?.id ??
      trips[0]?.id ??
      "demo-trip-0700"
    );
  }, [trips]);

  function openCreateModal() {
    const firstPickup = pickupLocations[0]?.id ?? activeLocations[0]?.id ?? "";
    const campus =
      activeLocations.find((l) => l.kind === "CAMPUS")?.id ?? activeLocations[1]?.id ?? "";
    setNewOriginId(firstPickup);
    setNewDestId(campus);
    setNewTime(`${dateFilter}T09:00`);
    setNewCapacity(30);
    setCreateOpen(true);
  }

  async function handleCreateTrip(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    if (!newOriginId || !newDestId || newOriginId === newDestId) {
      setBanner({ kind: "error", text: "Điểm đón và điểm đến phải khác nhau." });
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
          originId: newOriginId,
          destinationId: newDestId,
          departureTime: departureIso,
          capacity: newCapacity,
        }),
      });
      setCreateOpen(false);
      setBanner({ kind: "success", text: "Đã tạo chuyến mới và ghi Audit Log." });
      await loadData();
    } catch (err) {
      if (demoMode) {
        const originObj = locations.find((l) => l.id === newOriginId);
        const destObj = locations.find((l) => l.id === newDestId);
        const created: CoordinatorTrip = {
          id: `demo-trip-${Date.now()}`,
          origin: {
            id: newOriginId,
            name: originObj?.name ?? "Điểm đón",
            addressNote: originObj?.addressNote,
          },
          destination: { id: newDestId, name: destObj?.name ?? "FPTU Campus" },
          departureTime: departureIso,
          capacity: newCapacity,
          confirmedCount: 0,
          boardedCount: 0,
          availableSeats: newCapacity,
          waitlistCount: 0,
          status: "OPEN",
          boardingOpenedAt: null,
          vehicleCode: "51B-399.01",
        };
        setTrips((prev) => [created, ...prev]);
        setSelectedTripId(created.id);
        setCreateOpen(false);
        setBanner({ kind: "success", text: "Đã tạo chuyến mới (chế độ demo cục bộ)." });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Tạo chuyến thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTrip) return;
    setBanner(null);

    const trimmedReason = editReason.trim();
    if (trimmedReason.length < 5 || trimmedReason.length > 500) {
      setBanner({ kind: "error", text: "Vui lòng nhập lý do chỉnh sửa từ 5 đến 500 ký tự." });
      return;
    }
    const occupiedCount = Math.max(selectedTrip.confirmedCount, selectedTrip.boardedCount ?? 0);
    if (editCapacity < occupiedCount) {
      setBanner({
        kind: "error",
        text: `Đã có ${occupiedCount} vé xác nhận/lên xe, không thể giảm sức chứa xuống dưới ${occupiedCount}.`,
      });
      return;
    }

    setSubmitting(true);
    const departureIso = toOffsetIsoVN(editTime);
    try {
      await apiFetch(`/api/trips/${selectedTrip.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          departureTime: departureIso,
          capacity: editCapacity,
          reason: trimmedReason,
        }),
      });
      setEditReason("");
      setBanner({
        kind: "success",
        text: "Đã cập nhật chuyến, đôn hàng chờ (nếu tăng ghế) & ghi Audit Log.",
      });
      await loadData();
    } catch (err) {
      if (demoMode) {
        setTrips((prev) =>
          prev.map((t) => {
            if (t.id !== selectedTrip.id) return t;
            const delta = Math.max(0, editCapacity - t.capacity);
            const promoted = Math.min(delta, t.waitlistCount);
            const nextConfirmed = t.confirmedCount + promoted;
            const nextWaitlist = t.waitlistCount - promoted;
            return {
              ...t,
              departureTime: departureIso,
              capacity: editCapacity,
              confirmedCount: nextConfirmed,
              waitlistCount: nextWaitlist,
              availableSeats: Math.max(0, editCapacity - nextConfirmed),
            };
          }),
        );
        setEditReason("");
        setBanner({
          kind: "success",
          text: "Đã lưu chỉnh sửa chuyến & ghi Audit Log (demo cục bộ).",
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Cập nhật chuyến thất bại",
        });
      }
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
        text: "Đã hủy chuyến, chuyển toàn bộ vé sang CANCELLED (0 Strike) & thông báo SV.",
      });
      await loadData();
    } catch (err) {
      if (demoMode) {
        setTrips((prev) =>
          prev.map((t) =>
            t.id === cancelTrip.id
              ? { ...t, status: "CANCELLED", waitlistCount: 0, availableSeats: 0 }
              : t,
          ),
        );
        setCancelTrip(null);
        setCancelReason("");
        setBanner({
          kind: "success",
          text: "Đã hủy chuyến & thông báo toàn bộ sinh viên (demo cục bộ).",
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Hủy chuyến thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTriggerDemoReminders(e: React.FormEvent) {
    e.preventDefault();
    const targetTripId = demoTripId || firstBoardingTripId;
    setSubmitting(true);
    try {
      await apiFetch("/api/demo/trigger-reminders", {
        method: "POST",
        body: JSON.stringify({ tripId: targetTripId, type: demoReminderType }),
      });
      setDemoModalOpen(false);
      setBanner({
        kind: "success",
        text: `Đã giả lập gửi thông báo ${
          demoReminderType === "WAITLIST_WARN_60" ? "T-60p (Hàng chờ)" : "T-30p (Nhắc giờ đón)"
        }.`,
      });
    } catch (err) {
      if (demoMode) {
        setDemoModalOpen(false);
        setBanner({
          kind: "success",
          text: `Đã kích hoạt giả lập ${
            demoReminderType === "WAITLIST_WARN_60" ? "T-60p" : "T-30p"
          } (demo cục bộ).`,
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Trigger nhắc lịch thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateBackupTrip(sourceTrip: CoordinatorTrip) {
    setBanner(null);
    setSubmitting(true);
    try {
      await apiFetch(`/api/coordinator/trips/${sourceTrip.id}/backup`, {
        method: "POST",
      });
      setBanner({
        kind: "success",
        text: `Đã tạo chuyến tăng cường cho khung giờ ${formatTimeVN(sourceTrip.departureTime)} (${sourceTrip.origin.name} → ${sourceTrip.destination.name}).`,
      });
      await loadData();
    } catch (err) {
      if (demoMode) {
        const backupTrip: CoordinatorTrip = {
          ...sourceTrip,
          id: `demo-backup-${Date.now()}`,
          confirmedCount: 0,
          boardedCount: 0,
          availableSeats: sourceTrip.capacity,
          waitlistCount: 0,
          boardingOpenedAt: null,
          vehicleCode: "51B-999.02 (Tăng cường)",
        };
        setTrips((prev) => [backupTrip, ...prev]);
        setBanner({
          kind: "success",
          text: `Đã tạo chuyến tăng cường (chế độ demo cục bộ).`,
        });
      } else {
        setBanner({
          kind: "error",
          text: err instanceof Error ? err.message : "Tạo chuyến tăng cường thất bại",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6 text-sm text-[#565E74]">
        Đang tải bảng điều phối...
      </main>
    );
  }

  const navItems: OpsNavItem[] = [
    {
      key: "trips",
      label: "Quản lý chuyến",
      icon: ClipboardList,
      active: viewMode === "manage",
      onClick: () => setViewMode("manage"),
    },
    {
      key: "live-map",
      label: "Bản đồ Live Fleet",
      icon: MapPin,
      active: viewMode === "live-map",
      onClick: () => setViewMode("live-map"),
    },
    {
      key: "boarding",
      label: "Điểm danh Boarding",
      icon: QrCode,
      href: `/coordinator/trips/${firstBoardingTripId}/boarding`,
    },
    {
      key: "history",
      label: "Lịch sử vận hành",
      icon: History,
      active: viewMode === "history",
      onClick: () => {
        setViewMode("history");
        setHistoryFilter("ALL");
      },
    },
  ];

  const hasBoardedOnSelected = (selectedTrip?.boardedCount ?? 0) > 0;
  const isSelectedEditable = selectedTrip?.status === "OPEN";

  return (
    <OpsShell
      user={user}
      roleLabel="CAMPUS TRANSIT"
      navItems={navItems}
      breadcrumb={[
        "F-BUS Transit",
        "Điều phối viên",
        viewMode === "history" ? "Lịch sử vận hành" : "Quản lý chuyến",
      ]}
      title={viewMode === "history" ? "Lịch sử vận hành" : "Quản lý chuyến xe hôm nay"}
      statusWidget={
        <div className="liquid-glass-subtle rounded-xl border border-emerald-200/60 bg-emerald-50/40 p-3">
          <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <span>Ca trực ĐPV hôm nay</span>
          </div>
          <p className="mt-1 text-[11px] text-[#565E74]">
            06:00 – 19:00 · <strong className="text-[#191c1e]">{kpis.totalTrips} chuyến</strong>
          </p>
        </div>
      }
      headerActions={
        viewMode === "manage" ? (
          <>
            <button
              type="button"
              onClick={() => {
                setDemoTripId(firstBoardingTripId);
                setDemoModalOpen(true);
              }}
              className="liquid-glass inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#0F172A] transition hover:bg-white md:flex-none"
            >
              <BellRing className="h-4 w-4 text-[#F37021]" />
              <span>Giả lập mốc T-60p / T-30p</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="liquid-glass-orange liquid-shine inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition active:scale-95 md:flex-none"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo chuyến mới</span>
            </button>
          </>
        ) : undefined
      }
    >
      <div className="space-y-5">
        {demoMode && (
          <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-800">
            <span className="font-medium">
              Chế độ xem trước Frontend (Backend 8080 chưa bật) — dữ liệu tương tác cục bộ.
            </span>
            <div className="flex flex-wrap items-center gap-3 font-bold">
              <Link
                href={`/coordinator/trips/${firstBoardingTripId}/boarding`}
                className="text-[#0F172A] underline-offset-2 hover:underline"
              >
                Xem màn /boarding →
              </Link>
              <Link href="/admin" className="text-[#0F172A] underline-offset-2 hover:underline">
                Xem màn /admin →
              </Link>
              <button
                type="button"
                onClick={loadData}
                className="text-[#F37021] underline-offset-2 hover:underline"
              >
                Thử kết nối lại
              </button>
            </div>
          </div>
        )}

        {banner && (
          <div
            role="alert"
            className={`liquid-glass flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-semibold ${
              banner.kind === "success"
                ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                : "border-rose-200 bg-rose-50/80 text-rose-800"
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

        {/* Section Title Header matching Screen 06 */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
              {viewMode === "live-map"
                ? "Bản đồ Điều hành Đội xe Trực tuyến (Live Fleet)"
                : viewMode === "history"
                  ? "Lịch sử Vận hành Chuyến Buýt"
                  : "Điều phối Vận hành Tuyến Buýt"}
            </h2>
            <p className="text-xs text-[#565E74]">
              {viewMode === "live-map"
                ? "Theo dõi GPS xe 01–10 mỗi 2 giây, cảnh báo kẹt xe / hết xăng và chốt rời từng trạm"
                : viewMode === "history"
                  ? "Danh sách các chuyến đã xuất bến và đã hủy theo ngày"
                  : "Giám sát trạng thái chuyến, tỷ lệ lấp đầy & xử lý thay đổi thông số theo thời gian thực"}
            </p>
          </div>
        </div>

        {viewMode === "live-map" ? (
          <LiveFleetPanel allowDepartStop />
        ) : (
        <>

        {/* 4 KPI Summary Cards matching Screen 06 (manage view only) */}
        {viewMode === "manage" && (
          <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
                  Tổng chuyến hôm nay
                </p>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-50 text-[#F37021]">
                  <Bus className="h-3.5 w-3.5" />
                </div>
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#191c1e]">
                {kpis.totalTrips}
              </p>
              <p className="mt-0.5 text-[11px] text-[#565E74]">{kpis.openCount} chuyến đang mở</p>
            </div>
            <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
                  Ghế đã xác nhận
                </p>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <Users className="h-3.5 w-3.5" />
                </div>
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold text-[#F37021]">
                {kpis.confirmedSum}/{kpis.capacitySum}
              </p>
              <p className="mt-0.5 text-[11px] text-[#565E74]">
                {kpis.capacitySum > 0
                  ? `${Math.round((kpis.confirmedSum / kpis.capacitySum) * 100)}% tổng sức chứa`
                  : "Chưa có chuyến"}
              </p>
            </div>
            <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
                  Đang chờ (Waitlist)
                </p>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Clock className="h-3.5 w-3.5" />
                </div>
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold text-amber-600">
                {kpis.waitlistSum}
              </p>
              <p className="mt-0.5 text-[11px] text-[#565E74]">Xếp hàng FIFO tự động</p>
            </div>
            <div className="liquid-glass rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
                  Đã xuất bến
                </p>
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </div>
              </div>
              <p className="mt-1.5 font-display text-2xl font-bold text-emerald-600">
                {kpis.departedCount}
              </p>
              <p className="mt-0.5 text-[11px] text-[#565E74]">Đã chốt sổ đối soát</p>
            </div>
          </section>
        )}

        {/* Liquid Glass Filter Bar */}
        <section className="liquid-glass rounded-2xl p-4">
          <div className="flex flex-col gap-3.5 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
                  Ngày khởi hành
                </span>
                <div className="relative flex items-center">
                  <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-[#565E74]" />
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="w-full min-w-0 max-w-full rounded-xl border border-white/90 bg-white/75 py-2 pl-9 pr-3 text-xs font-semibold text-[#191c1e] shadow-2xs focus:border-[#F37021] focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#565E74]">
                  Điểm đón chuẩn
                </span>
                <div className="relative flex items-center">
                  <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-[#F37021]" />
                  <select
                    value={originFilter}
                    onChange={(e) => setOriginFilter(e.target.value)}
                    className="w-full min-w-0 max-w-full rounded-xl border border-white/90 bg-white/75 py-2 pl-9 pr-3 text-xs font-semibold text-[#191c1e] shadow-2xs focus:border-[#F37021] focus:outline-none"
                  >
                    <option value="">Tất cả điểm đón chuẩn</option>
                    {pickupLocations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            <div className="liquid-glass-subtle flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-xl p-1 sm:flex-wrap">
              {viewMode === "history"
                ? (
                    [
                      { id: "ALL", label: "Tất cả" },
                      { id: "DEPARTED", label: "Đã xuất bến" },
                      { id: "CANCELLED", label: "Đã hủy" },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setHistoryFilter(pill.id)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        historyFilter === pill.id
                          ? "bg-white font-bold text-[#F37021] shadow-xs"
                          : "text-[#565E74] hover:text-[#191c1e]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))
                : (
                    [
                      { id: "ALL", label: `Tất cả (${trips.length})` },
                      { id: "OPEN", label: `OPEN (${kpis.openCount})` },
                      { id: "BOARDING", label: `Đang Boarding (${kpis.boardingCount})` },
                      { id: "DEPARTED", label: `DEPARTED (${kpis.departedCount})` },
                      { id: "CANCELLED", label: `CANCELLED (${kpis.cancelledCount})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setStatusFilter(pill.id)}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        statusFilter === pill.id
                          ? "bg-white font-bold text-[#F37021] shadow-xs"
                          : "text-[#565E74] hover:text-[#191c1e]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
            </div>
          </div>
        </section>

        {/* Main Workspace (8 cols + 4 cols in manage view, full width in history view) */}
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Left Trip Cards Stack */}
          <div className={`space-y-3.5 ${viewMode === "history" ? "xl:col-span-12" : "xl:col-span-8"}`}>
            {loading ? (
              <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-[#565E74]">
                Đang tải danh sách chuyến xe...
              </div>
            ) : displayedTrips.length === 0 ? (
              <div className="liquid-glass rounded-2xl p-8 text-center text-sm text-[#565E74]">
                {viewMode === "history"
                  ? "Chưa có lịch sử chuyến đã xuất bến hoặc đã hủy trong ngày đã chọn."
                  : "Không có chuyến nào phù hợp bộ lọc hiện tại."}
              </div>
            ) : (
              displayedTrips.map((trip) => {
                const isSelected = trip.id === selectedTripId;
                const isBoarding = trip.status === "OPEN" && Boolean(trip.boardingOpenedAt);
                const boarded = trip.boardedCount ?? 0;
                const fillPct = Math.min(
                  100,
                  Math.round((trip.confirmedCount / Math.max(1, trip.capacity)) * 100),
                );

                return (
                  <article
                    key={trip.id}
                    className={`liquid-glass rounded-2xl p-5 transition-all hover:shadow-xl ${
                      isSelected && viewMode === "manage" ? "ring-2 ring-[#F37021]/60" : ""
                    }`}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      {/* Time & Route */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-2xl font-bold tracking-tight text-[#191c1e]">
                            {formatTimeVN(trip.departureTime)}
                          </span>

                          {isBoarding ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-700">
                              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-[#F37021]" />
                              ĐANG BOARDING
                            </span>
                          ) : trip.status === "OPEN" ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                trip.availableSeats === 0
                                  ? "border-amber-200 bg-amber-50 text-amber-700"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {trip.availableSeats === 0
                                ? "OPEN · Kín chỗ"
                                : `OPEN · Còn ${trip.availableSeats} ghế`}
                            </span>
                          ) : trip.status === "DEPARTED" ? (
                            <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                              DEPARTED
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                              CANCELLED
                            </span>
                          )}

                          {trip.vehicleCode && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-900/5 px-2 py-0.5 text-[11px] font-semibold text-[#565E74]">
                              <Bus className="h-3 w-3" />
                              {trip.vehicleCode} · {trip.capacity} chỗ
                            </span>
                          )}
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm font-bold text-[#191c1e]">
                          <span>{trip.origin.name}</span>
                          <ArrowRight className="h-4 w-4 text-[#F37021]" />
                          <span className="text-[#F37021]">{trip.destination.name}</span>
                        </div>
                        {trip.origin.addressNote && (
                          <p className="mt-0.5 text-xs text-[#565E74]">{trip.origin.addressNote}</p>
                        )}
                      </div>

                      {/* Capacity & Progress */}
                      <div className="w-full space-y-1.5 lg:w-56">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="flex items-center gap-1 text-[#565E74]">
                            <Users className="h-3.5 w-3.5" />
                            {isBoarding
                              ? `${boarded}/${trip.capacity} đã lên`
                              : `${trip.confirmedCount}/${trip.capacity} đã đặt`}
                          </span>
                          <span className="text-[#F37021]">{trip.waitlistCount} chờ</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                          <div
                            className={`h-full rounded-full transition-all ${
                              trip.status === "DEPARTED"
                                ? "bg-slate-500"
                                : "bg-gradient-to-r from-orange-400 to-[#F37021]"
                            }`}
                            style={{ width: `${fillPct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[11px] text-[#565E74]">
                          <span>Tỷ lệ lấp đầy {fillPct}%</span>
                          <span>
                            {isBoarding ? `Chưa lên: ${Math.max(0, trip.confirmedCount - boarded)}` : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 pt-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {trip.status === "OPEN" && (
                          <Link
                            href={`/coordinator/trips/${trip.id}/boarding`}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                              isBoarding
                                ? "liquid-glass-orange liquid-shine text-white"
                                : "bg-[#0F172A] text-white hover:bg-slate-800"
                            }`}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>{isBoarding ? "Vào điểm danh QR" : "Mở Boarding"}</span>
                          </Link>
                        )}

                        {trip.status === "OPEN" &&
                          trip.availableSeats === 0 &&
                          trip.waitlistCount > 0 && (
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => handleCreateBackupTrip(trip)}
                              className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-xl border border-orange-200/80 bg-orange-50/70 px-3 py-2 text-xs font-bold text-[#F37021] hover:bg-orange-100/70 disabled:opacity-50"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>Tạo chuyến tăng cường</span>
                            </button>
                          )}

                        {trip.status === "DEPARTED" && (
                          <Link
                            href={`/coordinator/trips/${trip.id}/boarding`}
                            className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#0F172A] hover:bg-white"
                          >
                            <ClipboardList className="h-3.5 w-3.5" />
                            <span>Xem đối soát</span>
                          </Link>
                        )}
                      </div>

                      {trip.status === "OPEN" && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTripId(trip.id);
                              if (typeof window !== "undefined" && window.innerWidth < 1280) {
                                editPanelRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                });
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                              isSelected
                                ? "border-[#F37021] bg-orange-50 text-[#F37021]"
                                : "border-slate-200/80 bg-white/70 text-[#191c1e] hover:bg-white"
                            }`}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            <span>{boarded > 0 ? "Sửa giờ (Khóa ghế)" : "Sửa chuyến"}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setCancelTrip(trip);
                              setCancelReason("");
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hủy chuyến</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Right Audit Edit Drawer (manage view only) */}
          {viewMode === "manage" && (
            <aside ref={editPanelRef} className="scroll-mt-20 xl:col-span-4">
              <div className="liquid-glass rounded-2xl p-5 xl:sticky xl:top-24">
              <div className="flex items-center justify-between border-b border-black/5 pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#F37021]">
                    Audit Log bắt buộc
                  </span>
                  <h2 className="font-display text-base font-bold text-[#191c1e]">
                    {selectedTrip
                      ? `Chỉnh sửa chuyến ${formatTimeVN(selectedTrip.departureTime)}`
                      : "Chọn một chuyến để sửa"}
                  </h2>
                </div>
                <Clock className="h-5 w-5 text-[#F37021]" />
              </div>

              {!selectedTrip ? (
                <p className="py-6 text-xs text-[#565E74]">
                  Bấm <strong>Sửa chuyến</strong> trên thẻ bên trái để điều chỉnh giờ chạy hoặc sức
                  chứa.
                </p>
              ) : !isSelectedEditable ? (
                <p className="py-6 text-xs text-[#565E74]">
                  Chuyến trạng thái <strong>{selectedTrip.status}</strong> đã khóa chỉnh sửa.
                </p>
              ) : (
                <form onSubmit={handleSaveEdit} className="mt-4 space-y-3.5">
                  {hasBoardedOnSelected && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-[11px] text-amber-800">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Chuyến đã có <strong>{selectedTrip.boardedCount} SV lên xe</strong> — khóa
                        chỉnh sửa Điểm đón, Điểm đến & Sức chứa.
                      </span>
                    </div>
                  )}

                  <label className="block">
                    <span className="text-[11px] font-bold text-[#565E74]">Điểm đón</span>
                    <select
                      value={editOriginId}
                      disabled
                      className="mt-1 w-full rounded-xl border border-slate-200/80 bg-slate-100/70 px-3 py-2 text-xs font-semibold text-[#565E74]"
                    >
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-bold text-[#565E74]">Điểm đến</span>
                    <select
                      value={editDestId}
                      disabled
                      className="mt-1 w-full rounded-xl border border-slate-200/80 bg-slate-100/70 px-3 py-2 text-xs font-semibold text-[#565E74]"
                    >
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="text-[11px] font-bold text-[#565E74]">Giờ khởi hành</span>
                      <input
                        type="datetime-local"
                        required
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        className="mt-1 w-full min-w-0 max-w-full rounded-xl border border-white/90 bg-white/80 px-3 py-2 text-xs font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none"
                      />
                    </label>

                    <label className="block">
                      <span className="text-[11px] font-bold text-[#565E74]">Sức chứa (ghế)</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        required
                        disabled={hasBoardedOnSelected}
                        value={editCapacity}
                        onChange={(e) => setEditCapacity(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-white/90 bg-white/80 px-3 py-2 text-xs font-semibold text-[#191c1e] focus:border-[#F37021] focus:outline-none disabled:bg-slate-100/70"
                      />
                    </label>
                  </div>
                  <p className="text-[11px] text-[#565E74]">
                    Tăng ghế tự đôn FIFO; không giảm dưới số vé đã xác nhận (
                    {selectedTrip.confirmedCount}).
                  </p>

                  <label className="block">
                    <span className="text-[11px] font-bold text-[#191c1e]">
                      Lý do chỉnh sửa <span className="text-rose-600">*</span>
                    </span>
                    <textarea
                      rows={3}
                      required
                      minLength={5}
                      maxLength={500}
                      placeholder="Vd: Đổi xe 35 chỗ do lượng sinh viên chờ cao"
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-white/90 bg-white/80 p-3 text-xs text-[#191c1e] placeholder:text-slate-400 focus:border-[#F37021] focus:outline-none"
                    />
                  </label>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditReason("")}
                      disabled={submitting}
                      className="rounded-xl px-3.5 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5 disabled:opacity-50"
                    >
                      Đặt lại
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="liquid-glass-orange liquid-shine rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                    >
                      {submitting ? "Đang lưu..." : "Lưu & Ghi Audit Log"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </aside>
          )}
        </div>
        </>
        )}
      </div>

      {/* Create Trip Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <h2 className="font-display text-lg font-bold text-[#191c1e]">Tạo chuyến xe mới</h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-[#565E74] hover:bg-black/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateTrip} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-xs font-bold text-[#565E74]">Điểm đón chuẩn</span>
                <select
                  required
                  value={newOriginId}
                  onChange={(e) => setNewOriginId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
                >
                  {pickupLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold text-[#565E74]">Điểm đến</span>
                <select
                  required
                  value={newDestId}
                  onChange={(e) => setNewDestId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
                >
                  {activeLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-bold text-[#565E74]">Ngày & Giờ chạy</span>
                  <input
                    type="datetime-local"
                    required
                    value={newTime}
                    onChange={(e) => setNewTime(e.target.value)}
                    className="mt-1 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-bold text-[#565E74]">Sức chứa (1–100)</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={newCapacity}
                    onChange={(e) => setNewCapacity(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  disabled={submitting}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-orange rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submitting ? "Đang tạo..." : "Mở chuyến & Ghi Audit Log"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Trip Modal */}
      {cancelTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <h2 className="font-display text-lg font-bold text-rose-700">
                Xác nhận hủy chuyến {formatTimeVN(cancelTrip.departureTime)}
              </h2>
              <button
                type="button"
                onClick={() => setCancelTrip(null)}
                className="rounded-lg p-1 text-[#565E74] hover:bg-black/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-xs text-[#565E74]">
              Toàn bộ vé <strong>CONFIRMED / WAITLISTED</strong> của chuyến{" "}
              <strong>
                {cancelTrip.origin.name} → {cancelTrip.destination.name}
              </strong>{" "}
              sẽ chuyển sang <strong>CANCELLED</strong> (không tính Strike) và gửi thông báo đồng
              loạt tới sinh viên.
            </p>
            <form onSubmit={handleConfirmCancel} className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-bold text-[#191c1e]">
                  Lý do hủy chuyến <span className="text-rose-600">*</span>
                </span>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  maxLength={500}
                  placeholder="Vd: Xe gặp sự cố kỹ thuật, gộp sang chuyến 08:00..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCancelTrip(null)}
                  disabled={submitting}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submitting ? "Đang hủy..." : "Xác nhận hủy chuyến"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Demo Reminder Trigger Modal */}
      {demoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="liquid-glass max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white/95 p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-black/5 pb-3">
              <h2 className="font-display text-lg font-bold text-[#191c1e]">
                Giả lập mốc nhắc lịch Demo
              </h2>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                className="rounded-lg p-1 text-[#565E74] hover:bg-black/5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleTriggerDemoReminders} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-xs font-bold text-[#565E74]">Chọn chuyến đang OPEN</span>
                <select
                  value={demoTripId}
                  onChange={(e) => setDemoTripId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
                >
                  {trips
                    .filter((t) => t.status === "OPEN")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {formatTimeVN(t.departureTime)} · {t.origin.name} → {t.destination.name}
                      </option>
                    ))}
                </select>
              </label>

              <div className="space-y-2">
                <span className="text-xs font-bold text-[#565E74]">Loại mốc thông báo</span>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
                  <input
                    type="radio"
                    name="demoType"
                    checked={demoReminderType === "WAITLIST_WARN_60"}
                    onChange={() => setDemoReminderType("WAITLIST_WARN_60")}
                    className="mt-0.5 accent-[#F37021]"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-[#191c1e]">T - 60 phút (WAITLIST_WARN_60)</p>
                    <p className="text-[#565E74]">
                      Cảnh báo toàn bộ SV hàng chờ cân nhắc phương án dự phòng hoặc ra bến vớt chỗ.
                    </p>
                  </div>
                </label>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3">
                  <input
                    type="radio"
                    name="demoType"
                    checked={demoReminderType === "REMINDER_30"}
                    onChange={() => setDemoReminderType("REMINDER_30")}
                    className="mt-0.5 accent-[#F37021]"
                  />
                  <div className="text-xs">
                    <p className="font-bold text-[#191c1e]">T - 30 phút (REMINDER_30)</p>
                    <p className="text-[#565E74]">
                      Nhắc giờ đón và hạn hủy miễn phạt cho toàn bộ SV đã có chỗ.
                    </p>
                  </div>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(false)}
                  disabled={submitting}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#565E74] hover:bg-black/5"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="liquid-glass-orange rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {submitting ? "Đang gửi..." : "Kích hoạt thông báo ngay"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </OpsShell>
  );
}
