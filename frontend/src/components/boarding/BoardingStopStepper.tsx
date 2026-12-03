"use client";

import { Check, Flag, MapPin, Navigation } from "lucide-react";
import type { RosterPassenger, RosterStopItem } from "@/types/coordinator";

interface BoardingStopStepperProps {
  stops: RosterStopItem[];
  currentStopOrder: number;
  selectedStopFilter: number | null;
  onSelectStopFilter: (stopOrder: number | null) => void;
  passengers: RosterPassenger[];
  isDeparted: boolean;
  cutoffDone: boolean;
  submitting: boolean;
  onOpenCutoffModal: () => void;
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
  cutoffDone,
  submitting,
  onOpenCutoffModal,
  onDepartStop,
  onOpenDepartTrip,
}: BoardingStopStepperProps) {
  if (stops.length < 2) return null;

  const maxOrder = stops[stops.length - 1].stopOrder;
  const lastBoardingOrder = stops[stops.length - 2].stopOrder;
  const currentStop =
    stops.find((s) => s.stopOrder === currentStopOrder) ?? stops[0];
  const currentStopLabel = currentStop.locationName || `Trạm ${currentStop.stopOrder}`;
  const isFinalBoardingStop = currentStopOrder >= lastBoardingOrder;

  const pendingAtCurrentStop = passengers.filter(
    (p) => p.status === "CONFIRMED" && (p.boardingStopOrder ?? 1) === currentStop.stopOrder,
  ).length;

  return (
    <section className="fbus-card rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[#EA580C]" aria-hidden="true" />
          <h2 className="font-display text-sm font-extrabold text-[#0F172A]">
            Lộ trình trạm dừng ({stops.length} trạm)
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
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting || cutoffDone}
              onClick={onOpenCutoffModal}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                cutoffDone
                  ? "border border-amber-200 bg-amber-50 text-amber-800"
                  : "cursor-pointer bg-[#EA580C] text-white hover:bg-[#DC5F14]"
              }`}
            >
              <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{cutoffDone ? "Đã chốt vắng mặt" : "Chốt vắng mặt"}</span>
            </button>

            {!isFinalBoardingStop ? (
              <button
                type="button"
                disabled={submitting || !cutoffDone}
                title={!cutoffDone ? "Vui lòng bấm Chốt vắng mặt trước khi rời trạm" : undefined}
                onClick={() =>
                  onDepartStop(currentStop.stopOrder, currentStopLabel, pendingAtCurrentStop)
                }
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Navigation className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>
                  Rời trạm {currentStopLabel}
                  {pendingAtCurrentStop > 0 ? ` (${pendingAtCurrentStop} chưa lên)` : ""}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || !cutoffDone}
                title={!cutoffDone ? "Vui lòng bấm Chốt vắng mặt trước khi hoàn thành chuyến" : undefined}
                onClick={onOpenDepartTrip}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Flag className="h-3.5 w-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Hoàn thành chuyến</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Horizontal transit progress stepper (nodes + connecting rail, zero boxy pills) */}
      <div className="overflow-x-auto pb-1">
        <ol className="flex min-w-max items-start">
          {stops.map((stop, idx) => {
            const isDestination = stop.stopOrder === maxOrder;
            const isPast = isDeparted || stop.stopOrder < currentStopOrder;
            const isCurrent = !isDeparted && stop.stopOrder === currentStopOrder;
            const isFiltered = selectedStopFilter === stop.stopOrder;
            const isLast = idx === stops.length - 1;

            const stopCount = passengers.filter(
              (p) => (p.boardingStopOrder ?? 1) === stop.stopOrder,
            ).length;

            const railCompleted = isDeparted || stop.stopOrder < currentStopOrder;

            return (
              <li
                key={stop.stopOrder}
                className={`relative flex items-start ${isLast ? "shrink-0" : "min-w-[160px] flex-1 pr-4"}`}
              >
                {/* Connecting horizontal rail */}
                {!isLast && (
                  <div
                    className={`absolute top-[13px] right-0 left-7 h-0.5 ${
                      railCompleted ? "bg-emerald-500" : "bg-slate-200"
                    }`}
                    aria-hidden="true"
                  />
                )}

                <button
                  type="button"
                  disabled={isDestination}
                  onClick={() =>
                    onSelectStopFilter(isFiltered ? null : stop.stopOrder)
                  }
                  className={`group relative z-10 flex flex-col items-start text-left ${
                    isDestination ? "cursor-default" : "cursor-pointer"
                  }`}
                >
                  {/* Node circle */}
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-extrabold transition ${
                      isPast && !isDestination
                        ? "bg-emerald-600 text-white"
                        : isCurrent
                          ? "bg-[#EA580C] text-white ring-4 ring-orange-100"
                          : isDestination && isDeparted
                            ? "bg-emerald-600 text-white"
                            : "border-2 border-slate-300 bg-white text-slate-500 group-hover:border-slate-400"
                    }`}
                  >
                    {isPast && !isDestination ? (
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      stop.stopOrder
                    )}
                  </span>

                  {/* Stop label + passenger count */}
                  <span
                    className={`mt-2 max-w-[140px] text-xs font-bold leading-snug ${
                      isFiltered
                        ? "text-[#2563EB] underline underline-offset-2"
                        : isCurrent
                          ? "text-[#0F172A]"
                          : isPast
                            ? "text-slate-700"
                            : "text-slate-500"
                    }`}
                  >
                    {stop.locationName || `Trạm ${stop.stopOrder}`}
                  </span>
                  <span className="mt-0.5 text-[11px] font-medium text-slate-400">
                    {isDestination
                      ? "Điểm đến"
                      : stopCount > 0
                        ? `${stopCount} khách đón`
                        : isCurrent
                          ? "Đang dừng"
                          : "Trạm đón"}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
