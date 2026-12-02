"use client";

import type { FormEvent } from "react";
import { Edit3, ExternalLink, MapPin, X } from "lucide-react";
import type { LocationItem } from "@/types/coordinator";

interface AdminLocationsTabProps {
  locations: LocationItem[];
  t14Fallback: boolean;
  submitting: boolean;
  editingLocation: LocationItem | null;
  locName: string;
  onLocNameChange: (val: string) => void;
  locKind: "PICKUP_POINT" | "CAMPUS";
  onLocKindChange: (val: "PICKUP_POINT" | "CAMPUS") => void;
  locNote: string;
  onLocNoteChange: (val: string) => void;
  locMapsUrl: string;
  onLocMapsUrlChange: (val: string) => void;
  onSubmit: (e: FormEvent) => void;
  onStartEdit: (loc: LocationItem) => void;
  onCancelEdit: () => void;
  onToggleLocation: (loc: LocationItem) => void;
}

export function AdminLocationsTab({
  locations,
  t14Fallback,
  submitting,
  editingLocation,
  locName,
  onLocNameChange,
  locKind,
  onLocKindChange,
  locNote,
  onLocNoteChange,
  locMapsUrl,
  onLocMapsUrlChange,
  onSubmit,
  onStartEdit,
  onCancelEdit,
  onToggleLocation,
}: AdminLocationsTabProps) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-11rem)] w-full max-w-5xl items-center justify-center">
      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="liquid-glass rounded-2xl border border-white/85 p-6">
          <div className="mb-4 flex items-center justify-between gap-2.5 border-b border-slate-200/70 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-orange-100 text-[#F37021]">
                <MapPin className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  {editingLocation ? "Chỉnh sửa Địa điểm chuẩn" : "Thêm Địa điểm chuẩn"}
                </h2>
                {t14Fallback && (
                  <p className="text-[11px] font-medium text-amber-700">
                    Chế độ demo cục bộ (chờ BE T-14 `/api/admin/locations`).
                  </p>
                )}
              </div>
            </div>
            {editingLocation && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" />
                <span>Hủy sửa</span>
              </button>
            )}
          </div>

          <form onSubmit={onSubmit} className="space-y-3">
            <label className="block">
              <span className="text-xs font-bold text-slate-600">Tên địa điểm</span>
              <input
                type="text"
                required
                placeholder="Vd: Vinhomes Grand Park"
                value={locName}
                onChange={(e) => onLocNameChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-semibold focus:border-[#F37021] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-600">Loại địa điểm</span>
              <select
                value={locKind}
                onChange={(e) => onLocKindChange(e.target.value as "PICKUP_POINT" | "CAMPUS")}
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
                onChange={(e) => onLocNoteChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs focus:border-[#F37021] focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-600">Google Maps URL</span>
              <input
                type="url"
                placeholder="https://maps.google.com/?q=..."
                value={locMapsUrl}
                onChange={(e) => onLocMapsUrlChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs focus:border-[#F37021] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="liquid-glass-orange liquid-shine w-full rounded-xl py-2.5 text-xs font-bold text-white disabled:opacity-50"
            >
              {submitting
                ? "Đang lưu..."
                : editingLocation
                  ? "Lưu thay đổi địa điểm"
                  : "Thêm địa điểm chuẩn"}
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
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white/65 p-3.5 transition hover:bg-white ${
                  editingLocation?.id === loc.id
                    ? "border-[#F37021] ring-1 ring-[#F37021]/40"
                    : "border-white/85"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{loc.name}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {loc.kind}
                    </span>
                  </div>
                  {loc.addressNote && (
                    <p className="mt-0.5 text-xs text-slate-500">{loc.addressNote}</p>
                  )}
                  {loc.mapsUrl && (
                    <a
                      href={loc.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#F37021] hover:underline"
                    >
                      <span>Mở Google Maps</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => onStartEdit(loc)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>Sửa</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => onToggleLocation(loc)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                      loc.active
                        ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                        : "bg-slate-200 text-slate-600 hover:bg-slate-300"
                    }`}
                  >
                    {loc.active ? "Đang hiện" : "Đã ẩn"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
