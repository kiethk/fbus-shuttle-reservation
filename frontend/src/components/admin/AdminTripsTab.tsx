"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bus,
  Calendar,
  Edit3,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { CreateTripModal } from "@/components/coordinator/CreateTripModal";
import { TripAuditEditDrawer } from "@/components/coordinator/TripAuditEditDrawer";
import { CancelTripModal } from "@/components/coordinator/CancelTripModal";
import { AdminLocationsTab } from "@/components/admin/AdminLocationsTab";
import { apiFetch } from "@/lib/api";
import { formatTimeVN, todayIsoVN } from "@/lib/format";

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
import type {
  CoordinatorCatalogRoute,
  CoordinatorCatalogVehicle,
  CoordinatorTrip,
  LocationItem,
} from "@/types/coordinator";

interface AdminTripsTabProps {
  locations: LocationItem[];
  submitting: boolean;
  editingLocation: LocationItem | null;
  locName: string;
  onLocNameChange: (val: string) => void;
  locKind: LocationItem["kind"];
  onLocKindChange: (val: LocationItem["kind"]) => void;
  locNote: string;
  onLocNoteChange: (val: string) => void;
  locMapsUrl: string;
  onLocMapsUrlChange: (val: string) => void;
  onSubmitLocation: (e: React.FormEvent) => void;
  onStartEditLocation: (loc: LocationItem) => void;
  onCancelEditLocation: () => void;
  onToggleLocation: (loc: LocationItem) => void;
  onBanner: (banner: { kind: "success" | "error"; text: string } | null) => void;
  onRefreshStats: () => void;
}

const PAGE_SIZE = 10;

export function AdminTripsTab({
  locations,
  submitting: parentSubmitting,
  editingLocation,
  locName,
  onLocNameChange,
  locKind,
  onLocKindChange,
  locNote,
  onLocNoteChange,
  locMapsUrl,
  onLocMapsUrlChange,
  onSubmitLocation,
  onStartEditLocation,
  onCancelEditLocation,
  onToggleLocation,
  onBanner,
  onRefreshStats,
}: AdminTripsTabProps) {
  const [subTab, setSubTab] = useState<"schedule" | "locations">("schedule");
  const [dateFilter, setDateFilter] = useState(() => todayIsoVN());
  const [routeFilter, setRouteFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "OPEN" | "DEPARTED" | "CANCELLED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);

  const [routes, setRoutes] = useState<CoordinatorCatalogRoute[]>([]);
  const [vehicles, setVehicles] = useState<CoordinatorCatalogVehicle[]>([]);
  const [trips, setTrips] = useState<CoordinatorTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [newRouteId, setNewRouteId] = useState("");
  const [newVehicleId, setNewVehicleId] = useState("");
  const [newOriginId, setNewOriginId] = useState("");
  const [newDestId, setNewDestId] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newCapacity, setNewCapacity] = useState(29);

  // Edit drawer state
  const [selectedTrip, setSelectedTrip] = useState<CoordinatorTrip | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editOriginId, setEditOriginId] = useState("");
  const [editDestId, setEditDestId] = useState("");
  const [editVehicleId, setEditVehicleId] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editCapacity, setEditCapacity] = useState(29);
  const [editReason, setEditReason] = useState("");

  // Cancel modal state
  const [cancelTrip, setCancelTrip] = useState<CoordinatorTrip | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const activeLocations = useMemo(
    () =>
      locations
        .filter((l) => l.active !== false)
        .sort((a, b) => a.name.localeCompare(b.name, "vi")),
    [locations],
  );

  const loadCatalog = useCallback(async () => {
    try {
      const res = await apiFetch<{
        routes: CoordinatorCatalogRoute[];
        vehicles: CoordinatorCatalogVehicle[];
      }>("/api/admin/trips/catalog");
      setRoutes(res.routes ?? []);
      setVehicles(res.vehicles ?? []);
    } catch {
      // Non-fatal
    }
  }, []);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ trips: CoordinatorTrip[] }>(
        `/api/admin/trips?date=${encodeURIComponent(dateFilter)}`,
      );
      setTrips(res.trips ?? []);
    } catch (err) {
      onBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Không tải được danh sách lịch chuyến.",
      });
    } finally {
      setLoading(false);
    }
  }, [dateFilter, onBanner]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  useEffect(() => {
    setPage(1);
  }, [dateFilter, routeFilter, statusFilter, searchQuery]);

  const filteredTrips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trips.filter((t) => {
      if (routeFilter !== "ALL" && t.routeCode !== routeFilter) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (q) {
        const hay = [
          formatTimeVN(t.departureTime),
          t.origin.name,
          t.destination.name,
          t.routeCode ?? "",
          t.vehicleCode ? `xe ${t.vehicleCode}` : "",
          t.licensePlate ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [trips, routeFilter, statusFilter, searchQuery]);

  const counts = useMemo(() => {
    let open = 0;
    let departed = 0;
    let cancelled = 0;
    for (const t of trips) {
      if (t.status === "OPEN") open++;
      else if (t.status === "DEPARTED") departed++;
      else if (t.status === "CANCELLED") cancelled++;
    }
    return { total: trips.length, open, departed, cancelled };
  }, [trips]);

  const totalPages = Math.max(1, Math.ceil(filteredTrips.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedTrips = useMemo(
    () => filteredTrips.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredTrips, safePage],
  );

  function openCreateModal() {
    const defaultRoute = routes[0] ?? null;
    setNewRouteId(defaultRoute?.id ?? "");
    setNewVehicleId("");
    setNewOriginId(defaultRoute?.originId ?? activeLocations[0]?.id ?? "");
    setNewDestId(defaultRoute?.destinationId ?? activeLocations[1]?.id ?? "");
    const today = todayIsoVN();
    if (dateFilter === today) {
      setNewTime(toLocalDatetimeInput(new Date(Date.now() + 20 * 60_000).toISOString()));
    } else {
      setNewTime(`${dateFilter}T08:00`);
    }
    setNewCapacity(29);
    setCreateOpen(true);
  }

  async function handlePrepareDemo() {
    onBanner(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ message?: string }>("/api/admin/demo/prepare", {
        method: "POST",
      });
      const today = todayIsoVN();
      if (dateFilter !== today) {
        setDateFilter(today);
      }
      await loadTrips();
      onRefreshStats();
      onBanner({
        kind: "success",
        text: res.message || "Đã khởi tạo chuyến demo (+5 phút) cùng danh sách vé sẵn sàng quét QR.",
      });
    } catch (err) {
      onBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Không thể khởi tạo dữ liệu demo.",
      });
    } finally {
      setBusy(false);
    }
  }

  function handleSelectRouteInCreate(routeId: string) {
    setNewRouteId(routeId);
    const r = routes.find((x) => x.id === routeId);
    if (r) {
      if (r.originId) setNewOriginId(r.originId);
      if (r.destinationId) setNewDestId(r.destinationId);
    }
  }

  function handleSelectVehicleInCreate(vehicleId: string) {
    setNewVehicleId(vehicleId);
    const v = vehicles.find((x) => x.id === vehicleId);
    if (v) setNewCapacity(v.capacity);
  }

  async function handleCreateTrip(e: React.FormEvent) {
    e.preventDefault();
    onBanner(null);
    if (!newTime) return;
    setBusy(true);
    try {
      await apiFetch("/api/trips", {
        method: "POST",
        body: JSON.stringify({
          routeId: newRouteId || undefined,
          vehicleId: newVehicleId || undefined,
          originId: newOriginId || undefined,
          destinationId: newDestId || undefined,
          departureTime: new Date(newTime).toISOString(),
          capacity: newCapacity,
        }),
      });
      setCreateOpen(false);
      onBanner({ kind: "success", text: "Đã tạo chuyến xe mới thành công." });
      await loadTrips();
      onRefreshStats();
    } catch (err) {
      onBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Tạo chuyến mới thất bại.",
      });
    } finally {
      setBusy(false);
    }
  }

  function openEditDrawer(trip: CoordinatorTrip) {
    setSelectedTrip(trip);
    setEditOriginId(trip.origin.id);
    setEditDestId(trip.destination.id);
    setEditVehicleId(trip.vehicleId ?? "");
    setEditTime(toLocalDatetimeInput(trip.departureTime));
    setEditCapacity(trip.capacity);
    setEditReason("");
    setEditOpen(true);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTrip) return;
    onBanner(null);
    if (!editReason.trim()) {
      onBanner({ kind: "error", text: "Vui lòng nhập lý do điều chỉnh chuyến." });
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/trips/${selectedTrip.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          originId: editOriginId || undefined,
          destinationId: editDestId || undefined,
          vehicleId: editVehicleId || undefined,
          departureTime: editTime ? new Date(editTime).toISOString() : undefined,
          capacity: editCapacity,
          reason: editReason.trim(),
        }),
      });
      setEditOpen(false);
      setSelectedTrip(null);
      onBanner({ kind: "success", text: "Đã cập nhật chuyến xe và ghi nhật ký hệ thống." });
      await loadTrips();
      onRefreshStats();
    } catch (err) {
      onBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Cập nhật chuyến xe thất bại.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmCancel(e: React.FormEvent) {
    e.preventDefault();
    if (!cancelTrip) return;
    onBanner(null);
    if (!cancelReason.trim()) {
      onBanner({ kind: "error", text: "Vui lòng nhập lý do hủy chuyến." });
      return;
    }
    setBusy(true);
    try {
      await apiFetch(`/api/trips/${cancelTrip.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      setCancelTrip(null);
      setCancelReason("");
      onBanner({ kind: "success", text: "Đã hủy chuyến xe và thông báo đến sinh viên." });
      await loadTrips();
      onRefreshStats();
    } catch (err) {
      onBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Hủy chuyến xe thất bại.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs font-semibold"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "schedule"}
            onClick={() => setSubTab("schedule")}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
              subTab === "schedule"
                ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <Bus className="h-3.5 w-3.5 text-[#EA580C]" />
            <span>Lịch chạy trong ngày ({counts.total})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "locations"}
            onClick={() => setSubTab("locations")}
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-3.5 transition ${
              subTab === "locations"
                ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                : "text-slate-600 hover:text-[#0F172A]"
            }`}
          >
            <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Điểm đón & Trạm dừng ({locations.length})</span>
          </button>
        </div>

        {subTab === "schedule" && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePrepareDemo()}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
            >
              <Sparkles className={`h-3.5 w-3.5 text-[#2563EB] ${busy ? "animate-spin" : ""}`} />
              <span>{busy ? "Đang tạo lại chuyến demo..." : "Chuẩn bị chuyến demo (+5p)"}</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14]"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo chuyến mới</span>
            </button>
          </div>
        )}
      </div>

      {subTab === "locations" ? (
        <AdminLocationsTab
          locations={locations}
          submitting={parentSubmitting}
          editingLocation={editingLocation}
          locName={locName}
          onLocNameChange={onLocNameChange}
          locKind={locKind}
          onLocKindChange={onLocKindChange}
          locNote={locNote}
          onLocNoteChange={onLocNoteChange}
          locMapsUrl={locMapsUrl}
          onLocMapsUrlChange={onLocMapsUrlChange}
          onSubmit={onSubmitLocation}
          onStartEdit={onStartEditLocation}
          onCancelEdit={onCancelEditLocation}
          onToggleLocation={onToggleLocation}
        />
      ) : (
        <>
          {/* Filter Bar */}
          <section className="fbus-card rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
              <label className="min-w-0 sm:col-span-4 lg:col-span-3">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Ngày khởi hành
                </span>
                <div className="relative min-w-0 overflow-hidden">
                  <Calendar className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={dateFilter}
                    onChange={(e) => setDateFilter(e.target.value)}
                    className="block h-10 w-full min-w-0 max-w-full appearance-none rounded-xl border border-slate-300 bg-white pr-2 pl-9 font-mono text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                  />
                </div>
              </label>

              <label className="min-w-0 sm:col-span-4 lg:col-span-4">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tuyến xe
                </span>
                <select
                  value={routeFilter}
                  onChange={(e) => setRouteFilter(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
                >
                  <option value="ALL">Tất cả tuyến ({routes.length})</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.code}>
                      {r.code} — {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="min-w-0 sm:col-span-4 lg:col-span-5">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tìm nhanh (giờ chạy, mã xe, biển số)
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Vd: 07:00, Xe 17, 51B..."
                    className="h-10 w-full rounded-xl border border-slate-300 bg-white pr-8 pl-9 text-xs font-semibold text-[#0F172A] outline-none placeholder:font-normal placeholder:text-slate-400 focus:border-[#2563EB]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Xóa từ khóa"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1">
                {(
                  [
                    { id: "ALL", label: `Tất cả (${counts.total})` },
                    { id: "OPEN", label: `Đang mở (${counts.open})` },
                    { id: "DEPARTED", label: `Đã xuất bến (${counts.departed})` },
                    { id: "CANCELLED", label: `Đã hủy (${counts.cancelled})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStatusFilter(pill.id)}
                    className={`h-8 shrink-0 cursor-pointer rounded-lg px-3 text-xs font-semibold transition ${
                      statusFilter === pill.id
                        ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-medium text-slate-500">
                Hiển thị <strong className="text-[#0F172A]">{filteredTrips.length}</strong> chuyến
              </span>
            </div>
          </section>

          {/* Trip List */}
          <section className="space-y-2.5">
            {loading ? (
              <div className="fbus-card rounded-2xl p-8 text-center text-sm text-slate-500">
                Đang tải lịch chuyến...
              </div>
            ) : paginatedTrips.length === 0 ? (
              <div className="fbus-card rounded-2xl p-8 text-center text-sm text-slate-500">
                Không có chuyến xe nào phù hợp bộ lọc trong ngày này.
              </div>
            ) : (
              paginatedTrips.map((trip) => {
                const statusBadge =
                  trip.status === "OPEN"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : trip.status === "DEPARTED"
                      ? "border-slate-200 bg-slate-100 text-slate-600"
                      : "border-rose-200 bg-rose-50 text-rose-700";
                const statusLabel =
                  trip.status === "OPEN"
                    ? "Đang mở"
                    : trip.status === "DEPARTED"
                      ? "Đã xuất bến"
                      : "Đã hủy";

                return (
                  <article
                    key={trip.id}
                    className="fbus-card flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-base font-extrabold text-[#0F172A]">
                          {formatTimeVN(trip.departureTime)}
                        </span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${statusBadge}`}>
                          {statusLabel}
                        </span>
                        <span className="font-mono text-slate-500">
                          {[
                            trip.routeCode,
                            trip.vehicleCode ? `Xe ${trip.vehicleCode}` : null,
                            trip.licensePlate,
                            `${trip.capacity} chỗ`,
                          ]
                            .filter(Boolean)
                            .join(" | ")}
                        </span>
                      </div>

                      <p className="truncate text-sm font-bold text-[#0F172A]">
                        {trip.origin.name}{" "}
                        <span className="text-[#EA580C]">→</span>{" "}
                        {trip.destination.name}
                      </p>

                      <p className="text-xs text-slate-500">
                        Đã đặt{" "}
                        <strong className="font-mono text-[#0F172A]">
                          {trip.confirmedCount}/{trip.capacity}
                        </strong>{" "}
                        | Đã lên{" "}
                        <strong className="font-mono text-emerald-700">
                          {trip.boardedCount ?? 0}
                        </strong>
                        {trip.waitlistCount > 0 && (
                          <>
                            {" "}
                            | Hàng chờ{" "}
                            <strong className="font-mono text-amber-700">
                              {trip.waitlistCount}
                            </strong>
                          </>
                        )}
                      </p>
                    </div>

                    {trip.status === "OPEN" && (
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openEditDrawer(trip)}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setCancelTrip(trip);
                            setCancelReason("");
                          }}
                          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hủy</span>
                        </button>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>

          {totalPages > 1 && (
            <div className="fbus-card flex items-center justify-between rounded-2xl px-4 py-3 text-xs text-slate-500">
              <span>
                Trang <strong className="text-[#0F172A]">{safePage}</strong> / {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          )}

          <CreateTripModal
            open={createOpen}
            routes={routes}
            vehicles={vehicles}
            existingTrips={trips}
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
            submitting={busy}
            onClose={() => setCreateOpen(false)}
            onSubmit={handleCreateTrip}
          />

          <TripAuditEditDrawer
            open={editOpen}
            selectedTrip={selectedTrip}
            activeLocations={activeLocations}
            vehicles={vehicles}
            existingTrips={trips}
            editOriginId={editOriginId}
            onEditOriginChange={setEditOriginId}
            editDestId={editDestId}
            onEditDestChange={setEditDestId}
            editVehicleId={editVehicleId}
            onEditVehicleChange={setEditVehicleId}
            editTime={editTime}
            onEditTimeChange={setEditTime}
            editCapacity={editCapacity}
            onEditCapacityChange={setEditCapacity}
            editReason={editReason}
            onEditReasonChange={setEditReason}
            submitting={busy}
            onClose={() => {
              setEditOpen(false);
              setSelectedTrip(null);
            }}
            onSubmit={handleSaveEdit}
          />

          <CancelTripModal
            trip={cancelTrip}
            reason={cancelReason}
            onReasonChange={setCancelReason}
            submitting={busy}
            onClose={() => setCancelTrip(null)}
            onSubmit={handleConfirmCancel}
          />
        </>
      )}
    </div>
  );
}
