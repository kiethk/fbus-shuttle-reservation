"use client";

interface MobileDepartBarProps {
  visible: boolean;
  cutoffDone?: boolean;
  boardedPct: number;
  boardedCount: number;
  capacity: number;
  availableSeats: number;
  submitting: boolean;
  onOpenCutoffModal?: () => void;
  onOpenDepartModal: () => void;
}

export function MobileDepartBar({
  visible,
  cutoffDone = false,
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
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-4 py-3 shadow-lg lg:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-2">
        <div className="text-xs">
          <p className="font-mono font-extrabold text-[#0F172A]">
            {boardedPct}% ({boardedCount}/{capacity})
          </p>
          <p className="text-[11px] text-slate-500">Còn trống {availableSeats} ghế</p>
        </div>
        <div className="flex flex-1 justify-end gap-2">
          {!cutoffDone && onOpenCutoffModal && (
            <button
              type="button"
              onClick={onOpenCutoffModal}
              disabled={submitting}
              className="min-h-[44px] rounded-xl bg-[#EA580C] px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#DC5F14] disabled:opacity-50"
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
            Hoàn thành chuyến
          </button>
        </div>
      </div>
    </div>
  );
}
