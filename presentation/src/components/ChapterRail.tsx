import type { ChapterId, ChapterMeta } from "../types/presentation";

export interface ChapterRailProps {
  chapters: ChapterMeta[];
  activeChapter: ChapterId;
  onSelectChapter: (id: ChapterId) => void;
}

export function ChapterRail({
  chapters,
  activeChapter,
  onSelectChapter,
}: ChapterRailProps) {
  return (
    <aside
      aria-label="Thanh tiến độ chương"
      className="fixed right-3 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-end min-[1420px]:flex"
    >
      <div className="glass-panel flex flex-col gap-1.5 rounded-2xl p-1.5">
        {chapters.map((chapter) => {
          const isActive = chapter.id === activeChapter;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onSelectChapter(chapter.id)}
              aria-current={isActive ? "location" : undefined}
              aria-label={`Chương ${chapter.index}: ${chapter.title}`}
              className="group relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <span
                className={`pointer-events-none absolute right-full top-1/2 mr-2.5 -translate-y-1/2 translate-x-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold opacity-0 shadow-md transition-all duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 ${
                  isActive
                    ? "border-orange-200 bg-white text-[#C2410C]"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                0{chapter.index} · {chapter.shortLabel}
              </span>

              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-[11px] font-semibold transition-all duration-200 ${
                  isActive
                    ? "bg-[#F37021] text-white shadow-sm shadow-[#F37021]/30"
                    : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-900"
                }`}
              >
                0{chapter.index}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
