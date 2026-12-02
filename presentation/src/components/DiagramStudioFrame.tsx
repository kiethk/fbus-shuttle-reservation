import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { DiagramCanvasRenderProps, DiagramTabMeta } from "../types/presentation";

export interface DiagramStudioFrameProps {
  eyebrow: string;
  title: string;
  description?: string;
  tabs: DiagramTabMeta[];
  activeTabId: string;
  onTabChange: (tabId: string) => void;
  renderDiagram: (props: DiagramCanvasRenderProps) => ReactNode;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 2.0;
const ZOOM_STEP = 0.15;
const AUTO_PLAY_MS = 2800;

interface ResolvedAsset {
  url: string;
  ext: "svg" | "png";
}

function clampZoom(value: number): number {
  return Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value)) * 100) / 100;
}

export function DiagramStudioFrame({
  eyebrow,
  title,
  description,
  tabs,
  activeTabId,
  onTabChange,
  renderDiagram,
}: DiagramStudioFrameProps) {
  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );

  const [mode, setMode] = useState<"interactive" | "blueprint">("interactive");
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [resolvedAsset, setResolvedAsset] = useState<ResolvedAsset | null>(null);

  const closeModalButtonRef = useRef<HTMLButtonElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const steps = activeTab?.steps ?? [];
  const totalSteps = steps.length;

  useEffect(() => {
    setActiveStepIndex(totalSteps > 0 ? 0 : -1);
    setIsPlaying(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [activeTab?.id, totalSteps]);

  useEffect(() => {
    if (!isPlaying || mode !== "interactive" || totalSteps === 0) return;
    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => (prev < 0 ? 0 : (prev + 1) % totalSteps));
    }, AUTO_PLAY_MS);

    return () => window.clearInterval(timer);
  }, [isPlaying, mode, totalSteps]);

  useEffect(() => {
    if (mode === "blueprint" && isPlaying) {
      setIsPlaying(false);
    }
  }, [mode, isPlaying]);

  useEffect(() => {
    if (mode !== "blueprint" || !activeTab?.assetBaseName) {
      setResolvedAsset(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const baseUrl = import.meta.env.BASE_URL || "./";
    const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;

    const candidates: Array<{ ext: "svg" | "png"; mime: string; url: string }> = [
      {
        ext: "svg",
        mime: "image/svg",
        url: `${normalizedBase}diagrams/${activeTab.assetBaseName}.svg`,
      },
      {
        ext: "png",
        mime: "image/png",
        url: `${normalizedBase}diagrams/${activeTab.assetBaseName}.png`,
      },
    ];

    async function probeAssets() {
      setResolvedAsset(null);
      for (const candidate of candidates) {
        if (cancelled) return;
        try {
          const response = await fetch(candidate.url, {
            method: "HEAD",
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) continue;
          const contentType = (response.headers.get("content-type") || "").toLowerCase();
          if (contentType.includes(candidate.mime)) {
            if (!cancelled) {
              setResolvedAsset({ url: candidate.url, ext: candidate.ext });
            }
            return;
          }
        } catch {
          // Graceful vector fallback
        }
      }
      if (!cancelled) setResolvedAsset(null);
    }

    void probeAssets();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [mode, activeTab?.assetBaseName]);

  useEffect(() => {
    if (!isFullscreen) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.dataset.modalOpen = "true";

    const focusTimer = window.setTimeout(() => {
      closeModalButtonRef.current?.focus();
    }, 30);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setIsFullscreen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      delete document.body.dataset.modalOpen;
    };
  }, [isFullscreen]);

  const handleSelectStep = useCallback((index: number) => {
    setIsPlaying(false);
    setMode("interactive");
    setActiveStepIndex(index);
  }, []);

  const handlePrevStep = useCallback(() => {
    if (totalSteps === 0) return;
    setIsPlaying(false);
    setActiveStepIndex((prev) => (prev <= 0 ? totalSteps - 1 : prev - 1));
  }, [totalSteps]);

  const handleNextStep = useCallback(() => {
    if (totalSteps === 0) return;
    setIsPlaying(false);
    setActiveStepIndex((prev) => (prev < 0 ? 0 : (prev + 1) % totalSteps));
  }, [totalSteps]);

  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, [data-interactive='true']")) return;

      dragStateRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: pan.x,
        originY: pan.y,
        moved: false,
      };
    },
    [pan.x, pan.y]
  );

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state.pointerId !== event.pointerId) return;

    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < 4) return;

    if (!state.moved) {
      state.moved = true;
      setIsDragging(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore
      }
    }

    setPan({ x: state.originX + dx, y: state.originY + dy });
  }, []);

  const handlePointerUp = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (state.pointerId !== event.pointerId) return;

    if (state.moved) {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Ignore
      }
    }

    dragStateRef.current.pointerId = null;
    dragStateRef.current.moved = false;
    setIsDragging(false);
  }, []);

  const activeStep =
    mode === "interactive" && activeStepIndex >= 0 && activeStepIndex < totalSteps
      ? steps[activeStepIndex]
      : null;

  const renderStudioBody = (inModal: boolean) => (
    <div
      className={`flex flex-col overflow-hidden border border-slate-200/90 bg-white shadow-[0_18px_50px_-24px_rgba(15,23,42,0.12)] ${
        inModal ? "h-full w-full rounded-none sm:rounded-3xl" : "rounded-3xl"
      }`}
    >
      {/* Unified Clean Top Bar: Tabs + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-slate-50/80 px-4 py-3 sm:px-5">
        <div
          role="tablist"
          aria-label={title}
          className="flex flex-wrap items-center gap-1.5"
        >
          {tabs.map((tab) => {
            const isSelected = tab.id === activeTab?.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onTabChange(tab.id)}
                className={`whitespace-nowrap cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] sm:text-sm ${
                  isSelected
                    ? "bg-[#F37021] text-white shadow-xs shadow-[#F37021]/25"
                    : "border border-slate-200/80 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Right Compact Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Pill */}
          <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setMode("interactive")}
              className={`whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                mode === "interactive"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Từng bước</span>
            </button>

            <button
              type="button"
              onClick={() => setMode("blueprint")}
              className={`whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                mode === "blueprint"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              <span>Toàn cảnh</span>
            </button>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Thu nhỏ"
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              className="whitespace-nowrap min-w-[2.9rem] cursor-pointer rounded-lg px-1.5 py-1 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Phóng to"
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleResetView}
              aria-label="Đặt lại khung nhìn"
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Fullscreen / Close */}
          {inModal ? (
            <button
              ref={closeModalButtonRef}
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Esc</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsFullscreen(true)}
              aria-label="Toàn màn hình"
              className="whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#F37021]/45 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Full</span>
            </button>
          )}
        </div>
      </div>

      {/* Crisp Light Diagram Viewport */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`canvas-grid-light relative select-none overflow-hidden text-slate-900 ${
          inModal ? "min-h-0 flex-1" : "min-h-[450px] sm:min-h-[540px] lg:min-h-[590px]"
        } ${isDragging ? "cursor-grabbing" : "cursor-grab"}`}
      >
        {/* Minimal status badge */}
        <div className="pointer-events-none absolute left-3.5 top-3.5 z-10">
          <span className="whitespace-nowrap inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 shadow-2xs">
            {mode === "blueprint" ? (
              resolvedAsset ? (
                <>
                  <ImageIcon className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  <span>
                    {activeTab?.assetBaseName}.{resolvedAsset.ext}
                  </span>
                </>
              ) : (
                <>
                  <Layers className="h-3 w-3 text-[#0284C7]" aria-hidden="true" />
                  <span>Toàn cảnh Vector</span>
                </>
              )
            ) : (
              <>
                <Sparkles className="h-3 w-3 text-[#F37021]" aria-hidden="true" />
                <span>
                  {activeStepIndex >= 0 && totalSteps > 0
                    ? `Bước ${activeStepIndex + 1}/${totalSteps}`
                    : "Tổng quan"}
                </span>
              </>
            )}
          </span>
        </div>

        {/* Transform Stage */}
        <div className="flex h-full min-h-[inherit] w-full items-center justify-center p-4 pt-11 sm:p-6 sm:pt-11">
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: "center center",
            }}
            className="w-full max-w-[1160px] transition-transform duration-150 ease-out will-change-transform"
          >
            {mode === "blueprint" && resolvedAsset ? (
              <div className="flex items-center justify-center">
                <img
                  src={resolvedAsset.url}
                  alt={activeTab?.label ?? title}
                  draggable={false}
                  onError={() => setResolvedAsset(null)}
                  className="max-h-[72vh] w-auto max-w-full rounded-2xl border border-slate-200 bg-white object-contain shadow-lg"
                />
              </div>
            ) : (
              renderDiagram({
                canvasTheme: "light",
                mode,
                activeStepIndex: mode === "blueprint" ? -1 : activeStepIndex,
                onSelectStep: handleSelectStep,
              })
            )}
          </div>
        </div>
      </div>

      {/* Ultra-Clean Bottom Presenter Bar */}
      {mode === "interactive" && totalSteps > 0 && (
        <div className="border-t border-slate-200/80 bg-white px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Compact Active Step Readout */}
            <div className="flex min-w-0 items-center gap-2.5">
              {activeStep ? (
                <>
                  <span className="whitespace-nowrap shrink-0 rounded-lg bg-orange-50 px-2.5 py-1 font-mono text-xs font-bold text-[#C2410C] ring-1 ring-orange-200/80">
                    0{activeStepIndex + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        {activeStep.title}
                      </h3>
                      {activeStep.ruleBadge && (
                        <span className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                          {activeStep.ruleBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 sm:text-sm">
                      {activeStep.summary}
                    </p>
                  </div>
                </>
              ) : (
                <p className="text-sm font-medium text-slate-600">
                  {activeTab?.label} — Chế độ tổng quan
                </p>
              )}
            </div>

            {/* Compact Step Controls */}
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handlePrevStep}
                aria-label="Bước trước"
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (activeStepIndex < 0) setActiveStepIndex(0);
                  setIsPlaying((prev) => !prev);
                }}
                className={`whitespace-nowrap inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                  isPlaying
                    ? "bg-amber-500 text-white hover:bg-amber-600"
                    : "bg-[#F37021] text-white hover:bg-[#EA580C]"
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleNextStep}
                aria-label="Bước tiếp"
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021]"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <div className="mx-1 hidden h-4 w-px bg-slate-200 sm:block" />

              {steps.map((step, idx) => {
                const isCurrent = idx === activeStepIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleSelectStep(idx)}
                    title={step.title}
                    aria-label={`Bước ${idx + 1}`}
                    aria-current={isCurrent ? "step" : undefined}
                    className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                      isCurrent
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveStepIndex((prev) => (prev === -1 ? 0 : -1));
                }}
                title="Xem tất cả"
                className={`whitespace-nowrap inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F37021] ${
                  activeStepIndex === -1
                    ? "border-sky-300 bg-sky-50 text-sky-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      {/* Compact Airy Section Header */}
      <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#F37021]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F37021]" aria-hidden="true" />
            {eyebrow}
          </span>
          <h2 className="mt-1.5 text-3xl font-extrabold text-slate-900 sm:text-4xl">
            {title}
          </h2>
        </div>
        {description && (
          <p className="max-w-md text-sm text-slate-500 sm:text-right">
            {description}
          </p>
        )}
      </div>

      {!isFullscreen && renderStudioBody(false)}

      {isFullscreen && (
        <div className="flex h-[540px] items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
          Đang trình chiếu toàn màn hình (Esc để đóng)
        </div>
      )}

      {isFullscreen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${title} — Toàn màn hình`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-0 backdrop-blur-md sm:p-5"
          >
            {renderStudioBody(true)}
          </div>,
          document.body
        )}
    </div>
  );
}
