"use client";

interface MobileDepartBarProps {
  visible: boolean;
  boardedPct: number;
  boardedCount: number;
  capacity: number;
  availableSeats: number;
  submitting: boolean;
  onOpenDepartModal: () => void;
}

export function MobileDepartBar({
  visible,
  boardedPct,
  boardedCount,
  capacity,
  availableSeats,
  submitting,
  onOpenDepartModal,
}: MobileDepartBarProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/80 bg-white/85 px-4 py-3 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="text-xs">
          <p className="font-bold text-[#191c1e]">
            {boardedPct}% ({boardedCount}/{capacity})
          </p>
          <p className="text-[11px] text-[#565E74]">Trống: {availableSeats} ghế</p>
        </div>
        <button
          type="button"
          onClick={onOpenDepartModal}
          disabled={submitting}
          className="min-h-[44px] flex-1 rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-slate-800 disabled:opacity-50"
        >
          Chốt Xe đã xuất bến (DEPARTED)
        </button>
      </div>
    </div>
  );
}
