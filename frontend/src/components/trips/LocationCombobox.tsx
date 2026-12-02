"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Bus, Crosshair, GraduationCap, MapPin, Search, TrainFront, X } from "lucide-react";
import type { LocationItem } from "@/types/student";

function normalizeVi(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

interface LocationComboboxProps {
  label: string;
  placeholder: string;
  locations: LocationItem[];
  valueId: string;
  pinnedCoords?: { lat: number; lng: number } | null;
  showQuickGeoActions?: boolean;
  onSelect: (id: string) => void;
  onUseCurrentGps?: () => void;
  onStartPinMode?: () => void;
  onClearPin?: () => void;
}

export function LocationCombobox({
  label,
  placeholder,
  locations,
  valueId,
  pinnedCoords,
  showQuickGeoActions = false,
  onSelect,
  onUseCurrentGps,
  onStartPinMode,
  onClearPin,
}: LocationComboboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const selectedLoc = useMemo(
    () => locations.find((l) => l.id === valueId) ?? null,
    [locations, valueId],
  );

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = normalizeVi(query);
    if (!q) return locations;
    return locations.filter(
      (loc) =>
        normalizeVi(loc.name).includes(q) ||
        (loc.addressNote && normalizeVi(loc.addressNote).includes(q)),
    );
  }, [locations, query]);

  const displayValue = open
    ? query
    : pinnedCoords
      ? `Vị trí đã ghim (${pinnedCoords.lat.toFixed(4)}, ${pinnedCoords.lng.toFixed(4)})`
      : selectedLoc?.name ?? "";

  return (
    <div ref={containerRef} className="relative min-w-0">
      <label className="mb-1.5 block whitespace-nowrap px-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
        {label}
      </label>

      <div className="relative">
        {pinnedCoords ? (
          <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#EA580C]" />
        ) : (
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        )}

        <input
          type="text"
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => {
            setQuery("");
            setOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!open) setOpen(true);
          }}
          className={`h-11 w-full rounded-xl border bg-white pr-9 pl-9 text-sm font-semibold outline-none transition ${
            pinnedCoords
              ? "border-orange-300 bg-orange-50/40 text-orange-900 focus:border-[#EA580C]"
              : "border-slate-300 text-[#0F172A] focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
          }`}
        />

        {(valueId || pinnedCoords || query) && (
          <button
            type="button"
            aria-label="Xóa lựa chọn"
            onClick={() => {
              setQuery("");
              if (pinnedCoords && onClearPin) onClearPin();
              else onSelect("");
              setOpen(true);
            }}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute right-0 left-0 z-50 mt-1.5 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
          {showQuickGeoActions && (
            <div className="mb-1.5 grid grid-cols-2 gap-1.5 border-b border-slate-100 pb-1.5">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onUseCurrentGps?.();
                }}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-2.5 py-2 text-xs font-bold text-[#2563EB] transition hover:bg-blue-100"
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Vị trí hiện tại</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onStartPinMode?.();
                }}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-orange-50 px-2.5 py-2 text-xs font-bold text-[#EA580C] transition hover:bg-orange-100"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Ghim trên bản đồ</span>
              </button>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500">
              Không tìm thấy trạm &ldquo;{query}&rdquo;. Thử gõ: <b>KTX</b>, <b>Metro</b>, <b>Vinhomes</b>, <b>Thủ Đức</b> hoặc <b>FPTU</b>.
            </div>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((loc) => {
                const isSelected = loc.id === valueId && !pinnedCoords;
                const isCampus = loc.kind === "CAMPUS";
                const isMetro = loc.kind === "METRO_STATION";
                return (
                  <li key={loc.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (pinnedCoords && onClearPin) onClearPin();
                        onSelect(loc.id);
                        setQuery("");
                        setOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                        isSelected
                          ? "bg-blue-50 font-bold text-[#2563EB]"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-white ${
                            isCampus ? "bg-[#EA580C]" : isMetro ? "bg-[#0891B2]" : "bg-[#2563EB]"
                          }`}
                        >
                          {isCampus ? (
                            <GraduationCap className="h-3.5 w-3.5" />
                          ) : isMetro ? (
                            <TrainFront className="h-3.5 w-3.5" />
                          ) : (
                            <Bus className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-[#0F172A]">
                            {loc.name}
                          </span>
                          {loc.addressNote && (
                            <span className="block truncate text-[10px] text-slate-400">
                              {loc.addressNote}
                            </span>
                          )}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                          isCampus
                            ? "bg-orange-100 text-[#EA580C]"
                            : isMetro
                              ? "bg-cyan-100 text-[#0891B2]"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {isCampus ? "Hub" : isMetro ? "Metro L1" : "F-BUS"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
