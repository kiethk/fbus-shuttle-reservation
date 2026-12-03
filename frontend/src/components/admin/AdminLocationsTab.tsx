"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Edit3, ExternalLink, MapPin, Search, X } from "lucide-react";
import type { LocationItem } from "@/types/coordinator";

interface AdminLocationsTabProps {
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
  onSubmit: (e: FormEvent) => void;
  onStartEdit: (loc: LocationItem) => void;
  onCancelEdit: () => void;
  onToggleLocation: (loc: LocationItem) => void;
}

const KIND_LABELS: Record<LocationItem["kind"], string> = {
  PICKUP_POINT: "Điểm đón",
  METRO_STATION: "Ga Metro",
  CAMPUS: "Campus",
};

export function AdminLocationsTab({
  locations,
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
  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState<"ALL" | LocationItem["kind"]>("ALL");

  const filteredLocations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return locations.filter((loc) => {
      if (kindFilter !== "ALL" && loc.kind !== kindFilter) return false;
      if (q) {
        const hay = `${loc.name} ${loc.addressNote ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [locations, search, kindFilter]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Add / Edit Form */}
      <section className="fbus-card h-fit rounded-2xl p-5 lg:col-span-4">
        <div className="mb-4 flex items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-[#EA580C]">
              <MapPin className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base font-bold text-[#0F172A]">
              {editingLocation ? "Chỉnh sửa điểm dừng" : "Thêm điểm dừng mới"}
            </h2>
          </div>
          {editingLocation && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              <X className="h-3.5 w-3.5" />
              <span>Hủy</span>
            </button>
          )}
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Tên địa điểm</span>
            <input
              type="text"
              required
              placeholder="Vd: Ga Metro Khu Công Nghệ Cao"
              value={locName}
              onChange={(e) => onLocNameChange(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Phân loại</span>
            <select
              value={locKind}
              onChange={(e) => onLocKindChange(e.target.value as LocationItem["kind"])}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#2563EB]"
            >
              <option value="PICKUP_POINT">Điểm đón sinh viên</option>
              <option value="METRO_STATION">Ga Metro Tuyến số 1</option>
              <option value="CAMPUS">Campus ĐH FPT</option>
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Ghi chú vị trí</span>
            <input
              type="text"
              placeholder="Vd: Cổng chính đối diện nhà bảo vệ"
              value={locNote}
              onChange={(e) => onLocNoteChange(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-bold text-slate-600">Đường dẫn Google Maps</span>
            <input
              type="url"
              placeholder="https://maps.google.com/?q=..."
              value={locMapsUrl}
              onChange={(e) => onLocMapsUrlChange(e.target.value)}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
            />
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="h-10 w-full cursor-pointer rounded-xl bg-[#EA580C] text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50"
          >
            {submitting
              ? "Đang lưu..."
              : editingLocation
                ? "Lưu thay đổi"
                : "Thêm điểm dừng"}
          </button>
        </form>
      </section>

      {/* Right: Searchable Directory */}
      <section className="fbus-card rounded-2xl p-5 lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Danh mục điểm dừng ({filteredLocations.length} / {locations.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên trạm..."
                className="h-9 w-44 rounded-xl border border-slate-300 bg-white pr-3 pl-8 text-xs text-[#0F172A] outline-none focus:border-[#2563EB]"
              />
            </div>
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-semibold">
              {(["ALL", "PICKUP_POINT", "METRO_STATION", "CAMPUS"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`h-8 cursor-pointer rounded-lg px-2.5 transition ${
                    kindFilter === k
                      ? "bg-white font-bold text-[#EA580C] shadow-2xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  {k === "ALL" ? "Tất cả" : KIND_LABELS[k]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="max-h-[62dvh] space-y-2 overflow-y-auto pr-1">
          {filteredLocations.map((loc) => (
            <div
              key={loc.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 transition hover:border-slate-300"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold text-[#0F172A]">{loc.name}</p>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {KIND_LABELS[loc.kind] ?? loc.kind}
                  </span>
                  {loc.active === false && (
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                      Đang ẩn
                    </span>
                  )}
                </div>
                {loc.addressNote && (
                  <p className="mt-0.5 text-[11px] text-slate-500">{loc.addressNote}</p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {loc.mapsUrl && (
                  <a
                    href={loc.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Bản đồ</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onStartEdit(loc)}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB]"
                >
                  <Edit3 className="h-3 w-3" />
                  <span>Sửa</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => onToggleLocation(loc)}
                  className="inline-flex h-8 cursor-pointer items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  {loc.active === false ? "Hiện" : "Ẩn"}
                </button>
              </div>
            </div>
          ))}
          {filteredLocations.length === 0 && (
            <p className="py-8 text-center text-xs text-slate-500">
              Không tìm thấy điểm dừng phù hợp.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
