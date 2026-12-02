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
  isPinning?: boolean;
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
  isPinning = false,
  onSelect,
  onUseCurrentGps,
  onStartPinMode,
  onClearPin,
}: LocationComboboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hoveredLoc, setHoveredLoc] = useState<LocationItem | null>(null);

  const selectedLoc = useMemo(
    () => locations.find((l) => l.id === valueId) ?? null,
    [locations, valueId],
  );

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setHoveredLoc(null);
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
    : isPinning
      ? "Click chọn vị trí trên bản đồ..."
      : selectedLoc
        ? selectedLoc.name
        : pinnedCoords
          ? "Vị trí đã ghim trên bản đồ"
          : "";

  return (
    <div ref={containerRef} className="relative min-w-0">
      <label className="mb-1.5 block whitespace-nowrap px-0.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
        {label}
      </label>

      <div className="relative">
        {pinnedCoords || isPinning ? (
          <MapPin className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-600" />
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
            isPinning
              ? "border-slate-500 bg-slate-50 text-slate-700"
              : pinnedCoords
                ? "border-slate-400 text-[#0F172A] focus:border-[#2563EB]"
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
        <div
          onMouseLeave={() => setHoveredLoc(null)}
          className="absolute right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          {(onUseCurrentGps || onStartPinMode) && (
            <div className="grid grid-cols-2 divide-x divide-slate-200 border-b border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => {
                  onUseCurrentGps?.();
                  setQuery("");
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center justify-center gap-1.5 px-2.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">Vị trí hiện tại</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onStartPinMode?.();
                  setQuery("");
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center justify-center gap-1.5 px-2.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <span className="truncate">Đặt ghim</span>
              </button>
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="px-3 py-4 text-center text-xs text-slate-500">
              Không tìm thấy trạm &ldquo;{query}&rdquo;. Thử gõ: <b>KTX</b>, <b>Metro</b>, <b>Vinhomes</b>, <b>Thủ Đức</b> hoặc <b>FPTU</b>.
            </div>
          ) : (
            <ul className="max-h-60 overflow-y-auto p-1 space-y-0.5">
              {filtered.map((loc) => {
                const isSelected = loc.id === valueId && !pinnedCoords;
                const isCampus = loc.kind === "CAMPUS";
                const isMetro = loc.kind === "METRO_STATION";
                return (
                  <li key={loc.id}>
                    <button
                      type="button"
                      title={loc.addressNote ? `${loc.name} — ${loc.addressNote}` : loc.name}
                      onMouseEnter={() => setHoveredLoc(loc)}
                      onClick={() => {
                        if (pinnedCoords && onClearPin) onClearPin();
                        onSelect(loc.id);
                        setQuery("");
                        setHoveredLoc(null);
                        setOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        isSelected
                          ? "bg-blue-50 font-bold text-[#2563EB]"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        {isCampus ? (
                          <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
                        ) : isMetro ? (
                          <TrainFront className="h-3.5 w-3.5 shrink-0 text-[#0891B2]" />
                        ) : (
                          <Bus className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                        )}
                        <span className="truncate font-semibold text-[#0F172A]">
                          {loc.name}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          isCampus
                            ? "bg-orange-100 text-[#EA580C]"
                            : isMetro
                              ? "bg-cyan-100 text-[#0891B2]"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {isCampus ? "Hub" : isMetro ? "Metro" : "F-BUS"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {hoveredLoc?.addressNote && (
            <div className="border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">Địa chỉ: </span>
              {hoveredLoc.addressNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
