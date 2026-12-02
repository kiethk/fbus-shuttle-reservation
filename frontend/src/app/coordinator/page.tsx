"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ClipboardList,
  History,
  MapPin,
  Plus,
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
  CoordinatorKpis,
  CoordinatorTrip,
  CoordinatorView,
  HistoryStatusFilter,
  LocationItem,
  StatusFilter,
} from "@/types/coordinator";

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

  const [selectedTripId, setSelectedTripId] = useState<string>("");
  const [editOriginId, setEditOriginId] = useState("");
  const [editDestId, setEditDestId] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editCapacity, setEditCapacity] = useState(30);
  const [editReason, setEditReason] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [newOriginId, setNewOriginId] = useState("");
  const [newDestId, setNewDestId] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newCapacity, setNewCapacity] = useState(30);

  const [cancelTrip, setCancelTrip] = useState<CoordinatorTrip | null>(null);
  const [cancelReason, setCancelReason] = useState("");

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

  const kpis: CoordinatorKpis = useMemo(() => {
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

    const hasBoarded = (selectedTrip.boardedCount ?? 0) > 0;
    if (!hasBoarded && (!editOriginId || !editDestId || editOriginId === editDestId)) {
      setBanner({ kind: "error", text: "Điểm đón và điểm đến phải khác nhau." });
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
      ? { departureTime: departureIso, reason: trimmedReason }
      : {
          originId: editOriginId,
          destinationId: editDestId,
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
      setBanner({
        kind: "success",
        text: "Đã cập nhật chuyến, đôn hàng chờ (nếu tăng ghế) & ghi Audit Log.",
      });
      await loadData();
    } catch (err) {
      if (demoMode) {
        const originObj = locations.find((l) => l.id === editOriginId);
        const destObj = locations.find((l) => l.id === editDestId);
        setTrips((prev) =>
          prev.map((t) => {
            if (t.id !== selectedTrip.id) return t;
            const nextCap = hasBoarded ? t.capacity : editCapacity;
            const delta = Math.max(0, nextCap - t.capacity);
            const promoted = Math.min(delta, t.waitlistCount);
            const nextConfirmed = t.confirmedCount + promoted;
            const nextWaitlist = t.waitlistCount - promoted;
            return {
              ...t,
              origin: hasBoarded || !originObj ? t.origin : { id: originObj.id, name: originObj.name, addressNote: originObj.addressNote },
              destination: hasBoarded || !destObj ? t.destination : { id: destObj.id, name: destObj.name },
              departureTime: departureIso,
              capacity: nextCap,
              confirmedCount: nextConfirmed,
              waitlistCount: nextWaitlist,
              availableSeats: Math.max(0, nextCap - nextConfirmed),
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
          backup: true,
          parentTripId: sourceTrip.id,
          vehicleCode: "51B-999.02 (Tăng cường)",
        };
        setTrips((prev) => [backupTrip, ...prev]);
        setBanner({
          kind: "success",
          text: "Đã tạo chuyến tăng cường (chế độ demo cục bộ).",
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

  function handleSelectTripForEdit(tripId: string) {
    setSelectedTripId(tripId);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      editPanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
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
                ? "Theo dõi GPS xe 01–18 mỗi 2 giây, cảnh báo kẹt xe / hết xăng và chốt rời từng trạm"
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

        {viewMode === "manage" && <CoordinatorKpiCards kpis={kpis} />}

        <CoordinatorFilterBar
          viewMode={viewMode}
          dateFilter={dateFilter}
          onDateChange={setDateFilter}
          originFilter={originFilter}
          onOriginChange={setOriginFilter}
          pickupLocations={pickupLocations}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          historyFilter={historyFilter}
          onHistoryFilterChange={setHistoryFilter}
          kpis={kpis}
        />

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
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
              displayedTrips.map((trip) => (
                <CoordinatorTripCard
                  key={trip.id}
                  trip={trip}
                  isSelected={trip.id === selectedTripId}
                  highlightSelected={viewMode === "manage"}
                  submitting={submitting}
                  onSelectEdit={handleSelectTripForEdit}
                  onCreateBackup={handleCreateBackupTrip}
                  onRequestCancel={(t) => {
                    setCancelTrip(t);
                    setCancelReason("");
                  }}
                />
              ))
            )}
          </div>

          {viewMode === "manage" && (
            <TripAuditEditDrawer
              panelRef={editPanelRef}
              selectedTrip={selectedTrip}
              pickupLocations={pickupLocations}
              activeLocations={activeLocations}
              editOriginId={editOriginId}
              onEditOriginChange={setEditOriginId}
              editDestId={editDestId}
              onEditDestChange={setEditDestId}
              editTime={editTime}
              onEditTimeChange={setEditTime}
              editCapacity={editCapacity}
              onEditCapacityChange={setEditCapacity}
              editReason={editReason}
              onEditReasonChange={setEditReason}
              submitting={submitting}
              onSubmit={handleSaveEdit}
            />
          )}
        </div>
        </>
        )}
      </div>

      <CreateTripModal
        open={createOpen}
        pickupLocations={pickupLocations}
        activeLocations={activeLocations}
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
