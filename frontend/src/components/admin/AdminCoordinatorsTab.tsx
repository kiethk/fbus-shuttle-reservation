"use client";

import { useEffect, useState } from "react";
import { Bus, Check, Loader2, UserCheck, UserPlus, Users, X } from "lucide-react";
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

export function AdminCoordinatorsTab({
  coordinators,
  submitting,
  onOpenCreate,
  onToggleStatus,
}: AdminCoordinatorsTabProps) {
  const [vehicles, setVehicles] = useState<AssignableVehicle[]>([]);
  const [assignedMap, setAssignedMap] = useState<Record<string, { ids: string[]; labels: string[] }>>(
    {},
  );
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
        // Default 1 coordinator = 1 bus; keep toggleable so admin can assign 1 (or more if needed)
        next.clear();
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
    <section className="fbus-card rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              Danh sách Điều phối viên ({coordinators.length})
            </h2>
            <p className="text-xs text-slate-500">
              Mỗi Điều phối viên phụ trách một xe buýt cố định để điểm danh trực tiếp trên xe.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14]"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Thêm ĐPV</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {coordinators.map((c) => {
          const labels = assignedMap[c.id]?.labels ?? c.assignedVehicleLabels ?? [];
          return (
            <div
              key={c.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
                  <UserCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-[#0F172A]">{c.fullName}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {c.active ? "Hoạt động" : "Đã khóa"}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{c.email}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    <span className="font-semibold text-slate-400">Xe phụ trách: </span>
                    {labels.length > 0 ? (
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {labels.join(" | ")}
                      </span>
                    ) : (
                      <span className="text-slate-400">Chưa gán xe</span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={submitting || vehicles.length === 0}
                  onClick={() => openAssignModal(c)}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#0F172A] transition hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-50"
                >
                  <Bus className="h-3.5 w-3.5" />
                  <span>Phân công xe</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => onToggleStatus(c)}
                  className="inline-flex h-9 cursor-pointer items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {c.active ? "Khóa tài khoản" : "Mở khóa"}
                </button>
              </div>
            </div>
          );
        })}
        {coordinators.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">
            Chưa có tài khoản Điều phối viên nào.
          </p>
        )}
      </div>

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
                Chọn 1 xe đi cùng Điều phối viên ({vehicles.length} xe khả dụng)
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
