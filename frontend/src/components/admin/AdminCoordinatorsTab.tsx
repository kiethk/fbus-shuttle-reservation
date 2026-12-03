"use client";

import { useEffect, useMemo, useState } from "react";
import { Bus, Check, Loader2, Lock, Search, Unlock, UserPlus, Users, X } from "lucide-react";
import { apiFetch, type AuthUser } from "@/lib/api";

export interface AdminCoordinatorItem extends AuthUser {
  assignedVehicleIds?: string[];
  assignedVehicleCodes?: string[];
  assignedVehicleLabels?: string[];
}

interface AssignableVehicle {
  id: string;
  vehicleCode: string;
  licensePlate: string;
  capacity: number;
}

interface AdminCoordinatorsTabProps {
  coordinators: AdminCoordinatorItem[];
  submitting: boolean;
  onOpenCreate: () => void;
  onToggleStatus: (coord: AuthUser) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ĐP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AdminCoordinatorsTab({
  coordinators,
  submitting,
  onOpenCreate,
  onToggleStatus,
}: AdminCoordinatorsTabProps) {
  const [vehicles, setVehicles] = useState<AssignableVehicle[]>([]);
  const [assignedMap, setAssignedMap] = useState<
    Record<string, { ids: string[]; labels: string[] }>
  >({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "LOCKED">("ALL");
  const [editingCoord, setEditingCoord] = useState<AdminCoordinatorItem | null>(null);
  const [draftIds, setDraftIds] = useState<Set<string>>(new Set());
  const [savingVehicles, setSavingVehicles] = useState(false);
  const [vehicleError, setVehicleError] = useState("");

  useEffect(() => {
    const next: Record<string, { ids: string[]; labels: string[] }> = {};
    for (const c of coordinators) {
      next[c.id] = {
        ids: c.assignedVehicleIds ?? [],
        labels: c.assignedVehicleLabels ?? [],
      };
    }
    setAssignedMap(next);
  }, [coordinators]);

  useEffect(() => {
    apiFetch<AssignableVehicle[]>("/api/admin/coordinators/vehicles")
      .then((list) => setVehicles(Array.isArray(list) ? list : []))
      .catch(() => setVehicles([]));
  }, []);

  const activeCount = useMemo(() => coordinators.filter((c) => c.active).length, [coordinators]);
  const lockedCount = coordinators.length - activeCount;

  const filteredCoordinators = useMemo(() => {
    const q = search.trim().toLowerCase();
    return coordinators.filter((c) => {
      if (statusFilter === "ACTIVE" && !c.active) return false;
      if (statusFilter === "LOCKED" && c.active) return false;
      if (!q) return true;
      const labels = (assignedMap[c.id]?.labels ?? c.assignedVehicleLabels ?? []).join(" ");
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        labels.toLowerCase().includes(q)
      );
    });
  }, [coordinators, search, statusFilter, assignedMap]);

  function openAssignModal(coord: AdminCoordinatorItem) {
    const currentIds = assignedMap[coord.id]?.ids ?? coord.assignedVehicleIds ?? [];
    setDraftIds(new Set(currentIds));
    setVehicleError("");
    setEditingCoord(coord);
  }

  function toggleVehicle(vehicleId: string) {
    setDraftIds((prev) => {
      const next = new Set(prev);
      if (next.has(vehicleId)) {
        next.delete(vehicleId);
      } else {
        next.add(vehicleId);
      }
      return next;
    });
  }

  async function handleSaveVehicles() {
    if (!editingCoord) return;
    setSavingVehicles(true);
    setVehicleError("");
    try {
      const res = await apiFetch<AdminCoordinatorItem>(
        `/api/admin/coordinators/${editingCoord.id}/vehicles`,
        {
          method: "PUT",
          body: JSON.stringify({ vehicleIds: Array.from(draftIds) }),
        },
      );
      setAssignedMap((prev) => ({
        ...prev,
        [editingCoord.id]: {
          ids: res.assignedVehicleIds ?? Array.from(draftIds),
          labels: res.assignedVehicleLabels ?? [],
        },
      }));
      setEditingCoord(null);
    } catch (err) {
      setVehicleError(err instanceof Error ? err.message : "Không thể lưu phân công xe.");
    } finally {
      setSavingVehicles(false);
    }
  }

  return (
    <section className="fbus-card overflow-hidden rounded-2xl">
      {/* Compact Header + Inline Search/Filter Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
            <Users className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-sm font-bold text-[#0F172A]">
                Danh sách Điều phối viên
              </h2>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600">
                {coordinators.length}
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">
              Phân công 1 xe cố định cho mỗi ĐPV
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên, email, xe..."
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-7 pl-8 text-xs font-medium text-[#0F172A] outline-none transition placeholder:text-slate-400 focus:border-[#F37021] focus:bg-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Xóa tìm kiếm"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Lọc trạng thái Điều phối viên"
            className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold"
          >
            {(
              [
                { id: "ALL", label: `Tất cả (${coordinators.length})` },
                { id: "ACTIVE", label: `Hoạt động (${activeCount})` },
                ...(lockedCount > 0 ? [{ id: "LOCKED" as const, label: `Khóa (${lockedCount})` }] : []),
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`h-full cursor-pointer whitespace-nowrap rounded-lg px-2.5 transition ${
                  statusFilter === tab.id
                    ? "bg-white font-bold text-[#0F172A] shadow-2xs"
                    : "text-slate-500 hover:text-[#0F172A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-[#EA580C] px-3.5 text-xs font-bold text-white transition hover:bg-[#DC5F14]"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thêm ĐPV</span>
          </button>
        </div>
      </div>

      {/* Compact Table List (no nested card borders) */}
      {filteredCoordinators.length === 0 ? (
        <p className="px-5 py-10 text-center text-xs text-slate-500">
          {coordinators.length === 0
            ? "Chưa có tài khoản Điều phối viên nào."
            : "Không tìm thấy Điều phối viên phù hợp bộ lọc."}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-2.5">Điều phối viên</th>
                <th className="px-4 py-2.5">Xe phụ trách</th>
                <th className="px-4 py-2.5">Trạng thái</th>
                <th className="px-5 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredCoordinators.map((c) => {
                const labels = assignedMap[c.id]?.labels ?? c.assignedVehicleLabels ?? [];
                return (
                  <tr key={c.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-50 text-[11px] font-bold text-[#EA580C]">
                          {getInitials(c.fullName)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0F172A]">{c.fullName}</p>
                          <p className="truncate text-[11px] text-slate-500">{c.email}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {labels.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {labels.map((label) => (
                            <span
                              key={label}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F172A]"
                            >
                              <Bus className="h-3 w-3 text-[#EA580C]" aria-hidden="true" />
                              {label}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Chưa gán xe</span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          c.active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.active ? "bg-emerald-500" : "bg-rose-500"
                          }`}
                        />
                        {c.active ? "Hoạt động" : "Đã khóa"}
                      </span>
                    </td>

                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={submitting || vehicles.length === 0}
                          onClick={() => openAssignModal(c)}
                          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
                        >
                          <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Phân công xe</span>
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => onToggleStatus(c)}
                          title={c.active ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                          className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition disabled:opacity-50 ${
                            c.active
                              ? "border-slate-200 bg-white text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {c.active ? (
                            <>
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>Khóa</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3 w-3" aria-hidden="true" />
                              <span>Mở khóa</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Assign Vehicle Modal */}
      {editingCoord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88dvh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="font-display text-base font-extrabold text-[#0F172A]">
                  Phân công xe phụ trách
                </h3>
                <p className="text-xs text-slate-500">
                  {editingCoord.fullName} | {editingCoord.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCoord(null)}
                aria-label="Đóng"
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-xs">
              <span className="font-semibold text-slate-600">
                Đã chọn <strong className="font-mono text-[#0F172A]">{draftIds.size}</strong> xe (
                {vehicles.length} xe khả dụng — Xe 19, 20 là dự phòng)
              </span>
              {draftIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftIds(new Set())}
                  className="cursor-pointer font-semibold text-slate-500 hover:underline"
                >
                  Bỏ chọn
                </button>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-4">
              {vehicleError && (
                <p className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                  {vehicleError}
                </p>
              )}
              {vehicles.map((v) => {
                const checked = draftIds.has(v.id);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => toggleVehicle(v.id)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                      checked
                        ? "border-[#2563EB] bg-blue-50/60"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-extrabold text-[#0F172A]">
                        Xe {v.vehicleCode} | {v.licensePlate}
                      </span>
                      <p className="truncate text-xs text-slate-600">{v.capacity} chỗ</p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        checked
                          ? "border-[#2563EB] bg-[#2563EB] text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setEditingCoord(null)}
                disabled={savingVehicles}
                className="inline-flex h-10 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={savingVehicles}
                onClick={handleSaveVehicles}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-60"
              >
                {savingVehicles && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Lưu phân công</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
