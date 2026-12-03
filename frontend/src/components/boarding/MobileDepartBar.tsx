"use client";

interface MobileDepartBarProps {
  visible: boolean;
  cutoffDone: boolean;
  boardedPct: number;
  boardedCount: number;
  capacity: number;
  availableSeats: number;
  submitting: boolean;
  onOpenCutoffModal: () => void;
  onOpenDepartModal: () => void;
}

export function MobileDepartBar({
  visible,
  cutoffDone,
  boardedPct,
  boardedCount,
  capacity,
  availableSeats,
  submitting,
  onOpenCutoffModal,
  onOpenDepartModal,
}: MobileDepartBarProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/80 bg-white/85 px-4 py-3 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
        <div className="text-xs">
          <p className="font-bold text-[#191c1e]">
            {boardedPct}% ({boardedCount}/{capacity})
          </p>
          <p className="text-[11px] text-[#565E74]">Trống: {availableSeats} ghế</p>
        </div>
        <div className="flex flex-1 justify-end gap-2">
          {!cutoffDone && (
            <button
              type="button"
              onClick={onOpenCutoffModal}
              disabled={submitting}
              className="liquid-glass-orange min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-50"
            >
              Chốt vắng mặt
            </button>
          )}
          <button
            type="button"
            onClick={onOpenDepartModal}
            disabled={submitting}
            className="min-h-[44px] rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-bold text-white shadow-md hover:bg-slate-800 disabled:opacity-50"
          >
            Rời bến
          </button>
        </div>
      </div>
    </div>
  );
}
