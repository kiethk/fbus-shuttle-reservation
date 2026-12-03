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
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white px-4 py-3 shadow-lg lg:hidden">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3">
        <div className="text-xs">
          <p className="font-mono font-extrabold text-[#0F172A]">
            {boardedPct}% ({boardedCount}/{capacity})
          </p>
          <p className="text-[11px] text-slate-500">Còn trống {availableSeats} ghế</p>
        </div>
        <button
          type="button"
          onClick={onOpenDepartModal}
          disabled={submitting}
          className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center rounded-xl bg-[#0F172A] px-4 text-xs font-extrabold text-white transition hover:bg-slate-800 disabled:opacity-50"
        >
          Chốt điểm danh &amp; Xuất bến
        </button>
      </div>
    </div>
  );
}
