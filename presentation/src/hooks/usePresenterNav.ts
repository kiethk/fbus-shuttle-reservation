import { useCallback, useEffect, useState } from "react";
import type { ChapterId, ChapterMeta } from "../types/presentation";

export const CHAPTERS: ChapterMeta[] = [
  { id: "context", index: 1, shortLabel: "Context & Scope", title: "Tổng quan & Phạm vi" },
  { id: "architecture", index: 2, shortLabel: "Architecture", title: "Kiến trúc & DFD-0" },
  { id: "flows", index: 3, shortLabel: "Swimlanes", title: "Luồng nghiệp vụ" },
  { id: "demo", index: 4, shortLabel: "Live Demo", title: "Demo trực tiếp" },
  { id: "team", index: 5, shortLabel: "Team", title: "5 Thành viên" },
];

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

function isModalCurrentlyOpen(): boolean {
  if (typeof document === "undefined") return false;
  if (document.body.dataset.modalOpen === "true") return true;
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
}

export function usePresenterNav() {
  const [activeChapter, setActiveChapter] = useState<ChapterId>("context");

  const scrollToChapter = useCallback((id: ChapterId) => {
    const el = document.getElementById(id);
    if (!el) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      behavior: prefersReduced ? "auto" : "smooth",
      block: "start",
    });
    setActiveChapter(id);
  }, []);

  const scrollByDelta = useCallback(
    (delta: -1 | 1) => {
      const currentIdx = CHAPTERS.findIndex((c) => c.id === activeChapter);
      const safeIdx = currentIdx === -1 ? 0 : currentIdx;
      const nextIdx = Math.max(0, Math.min(CHAPTERS.length - 1, safeIdx + delta));
      const target = CHAPTERS[nextIdx];
      if (target && target.id !== activeChapter) {
        scrollToChapter(target.id);
      }
    },
    [activeChapter, scrollToChapter]
  );

  useEffect(() => {
    let rafId = 0;

    const updateActiveFromScroll = () => {
      rafId = 0;
      const anchorY = window.innerHeight * 0.35;
      let bestId: ChapterId = CHAPTERS[0].id;
      let bestDistance = Number.POSITIVE_INFINITY;

      const scrollBottom = window.scrollY + window.innerHeight;
      const docHeight = document.documentElement.scrollHeight;
      if (docHeight - scrollBottom < 64) {
        setActiveChapter(CHAPTERS[CHAPTERS.length - 1].id);
        return;
      }

      for (const chapter of CHAPTERS) {
        const el = document.getElementById(chapter.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY && rect.bottom >= anchorY) {
          bestId = chapter.id;
          bestDistance = 0;
          break;
        }
        const dist = Math.min(Math.abs(rect.top - anchorY), Math.abs(rect.bottom - anchorY));
        if (dist < bestDistance) {
          bestDistance = dist;
          bestId = chapter.id;
        }
      }

      setActiveChapter(bestId);
    };

    const onScroll = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(updateActiveFromScroll);
      }
    };

    updateActiveFromScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      if (isModalCurrentlyOpen()) return;

      if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollByDelta(1);
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollByDelta(-1);
        return;
      }

      if (event.key >= "1" && event.key <= "5") {
        const idx = Number(event.key) - 1;
        const chapter = CHAPTERS[idx];
        if (chapter) {
          event.preventDefault();
          scrollToChapter(chapter.id);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scrollByDelta, scrollToChapter]);

  return {
    chapters: CHAPTERS,
    activeChapter,
    scrollToChapter,
    scrollToNext: () => scrollByDelta(1),
    scrollToPrev: () => scrollByDelta(-1),
  };
}
