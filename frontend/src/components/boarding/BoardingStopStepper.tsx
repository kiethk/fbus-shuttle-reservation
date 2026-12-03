"use client";

import { Check, ChevronRight, Flag, MapPin, Navigation } from "lucide-react";
import type { RosterPassenger, RosterStopItem } from "@/types/coordinator";

interface BoardingStopStepperProps {
  stops: RosterStopItem[];
  currentStopOrder: number;
  selectedStopFilter: number | null;
  onSelectStopFilter: (stopOrder: number | null) => void;
  passengers: RosterPassenger[];
  isDeparted: boolean;
  submitting: boolean;
  onDepartStop: (stopOrder: number, stopName: string, unboardedCount: number) => void;
  onOpenDepartTrip: () => void;
}

export function BoardingStopStepper({
  stops,
  currentStopOrder,
  selectedStopFilter,
  onSelectStopFilter,
  passengers,
  isDeparted,
  submitting,
  onDepartStop,
  onOpenDepartTrip,
}: BoardingStopStepperProps) {
  if (stops.length < 2) return null;

  const maxOrder = stops[stops.length - 1].stopOrder;
  const lastBoardingOrder = stops[stops.length - 2].stopOrder;
  const currentStop =
    stops.find((s) => s.stopOrder === currentStopOrder) ?? stops[0];
  const isFinalBoardingStop = currentStopOrder >= lastBoardingOrder;

  const pendingAtCurrentStop = passengers.filter(
    (p) => p.status === "CONFIRMED" && (p.boardingStopOrder ?? 1) === currentStop.stopOrder,
  ).length;

  return (
    <section className="fbus-card rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
          <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
            Tiến độ trạm trên tuyến ({stops.length} trạm)
          </h2>
          {selectedStopFilter !== null && (
            <button
              type="button"
              onClick={() => onSelectStopFilter(null)}
              className="cursor-pointer text-xs font-bold text-[#2563EB] hover:underline"
            >
              Hiện tất cả trạm
            </button>
          )}
        </div>

        {!isDeparted && (
          <div className="flex items-center gap-2">
            {!isFinalBoardingStop ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  onDepartStop(currentStop.stopOrder, currentStop.name, pendingAtCurrentStop)
                }
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#EA580C] px-4 text-xs font-extrabold text-white transition hover:bg-[#DC5F14] disabled:opacity-50"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Chốt rời trạm {currentStop.name}
                  {pendingAtCurrentStop > 0 ? ` (${pendingAtCurrentStop} chưa lên)` : ""}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={onOpenDepartTrip}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                <Flag className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Kết thúc chuyến (Xuất bến)</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Horizontal scrollable stop track */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {stops.map((stop, idx) => {
          const isDestination = stop.stopOrder === maxOrder;
          const isPast = isDeparted || stop.stopOrder < currentStopOrder;
          const isCurrent = !isDeparted && stop.stopOrder === currentStopOrder;
          const isFiltered = selectedStopFilter === stop.stopOrder;

          const stopCount = passengers.filter(
            (p) => (p.boardingStopOrder ?? 1) === stop.stopOrder,
          ).length;

          return (
            <div key={stop.locationId} className="flex shrink-0 items-center gap-1.5">
              {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />}
              <button
                type="button"
                disabled={isDestination}
                onClick={() =>
                  onSelectStopFilter(isFiltered ? null : stop.stopOrder)
                }
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  isDestination
                    ? "cursor-default border-slate-200 bg-slate-50 text-slate-500"
                    : isFiltered
                      ? "cursor-pointer border-[#2563EB] bg-blue-50 text-[#2563EB]"
                      : isCurrent
                        ? "cursor-pointer border-[#EA580C] bg-orange-50 text-[#EA580C]"
                        : isPast
                          ? "cursor-pointer border-emerald-200 bg-emerald-50/70 text-emerald-700"
                          : "cursor-pointer border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {isPast && !isDestination ? (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      isCurrent
                        ? "animate-pulse bg-[#EA580C]"
                        : isDestination
                          ? "bg-slate-400"
                          : "bg-slate-300"
                    }`}
                  />
                )}
                <span>
                  {stop.stopOrder}. {stop.name}
                </span>
                {!isDestination && stopCount > 0 && (
                  <span className="font-mono text-[11px] opacity-80">({stopCount})</span>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
