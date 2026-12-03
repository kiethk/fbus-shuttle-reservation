import { ArrowUpRight, Keyboard } from "lucide-react";
import type { ChapterId, ChapterMeta } from "../types/presentation";

export interface NavbarProps {
  chapters: ChapterMeta[];
  activeChapter: ChapterId;
  onSelectChapter: (id: ChapterId) => void;
  onJumpToDemo: () => void;
}

export function Navbar({
  chapters,
  activeChapter,
  onSelectChapter,
  onJumpToDemo,
}: NavbarProps) {
  return (
    <header className="glass-nav sticky top-0 z-40 w-full">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Official F-BUS Brand Logo */}
        <button
          type="button"
          onClick={() => onSelectChapter("context")}
          className="group flex shrink-0 cursor-pointer items-center gap-2.5 rounded-xl px-1 py-1 text-left transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
          aria-label="Về đầu trang F-BUS"
        >
          <img
            src={`${import.meta.env.BASE_URL}brand/fbus-logo.png`}
            alt="F-BUS – FPTU Student Shuttle"
            className="h-8 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </button>

        {/* 5 Chapter Pills */}
        <nav
          aria-label="Điều hướng chương"
          className="hidden items-center gap-1 rounded-full border border-slate-200/90 bg-slate-100/80 p-1 md:flex"
        >
          {chapters.map((chapter) => {
            const isActive = chapter.id === activeChapter;
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => onSelectChapter(chapter.id)}
                aria-current={isActive ? "location" : undefined}
                className={`whitespace-nowrap cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                  isActive
                    ? "bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span
                  className={`mr-1.5 font-mono text-[10px] ${
                    isActive ? "text-[#F37021]" : "text-slate-400"
                  }`}
                >
                  0{chapter.index}
                </span>
                {chapter.shortLabel}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500 xl:flex"
            title="Phím mũi tên Trái/Phải hoặc 1–5 để chuyển chương"
          >
            <Keyboard className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span className="whitespace-nowrap font-mono text-slate-700">← →</span>
            <span className="text-slate-300">·</span>
            <span className="whitespace-nowrap font-mono text-slate-700">1–5</span>
          </div>

          <button
            type="button"
            onClick={onJumpToDemo}
            className="btn-shine whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#F37021] px-4 py-1.5 text-xs font-semibold text-white shadow-sm shadow-[#F37021]/25 transition-colors hover:bg-[#EA580C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          >
            <span>Live Demo</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Mobile chapter strip */}
      <nav
        aria-label="Điều hướng chương di động"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-200/80 bg-white/90 px-4 py-2 md:hidden"
      >
        {chapters.map((chapter) => {
          const isActive = chapter.id === activeChapter;
          return (
            <button
              key={chapter.id}
              type="button"
              onClick={() => onSelectChapter(chapter.id)}
              aria-current={isActive ? "location" : undefined}
              className={`whitespace-nowrap shrink-0 cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                isActive
                  ? "bg-[#F37021] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900"
              }`}
            >
              0{chapter.index} · {chapter.shortLabel}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
