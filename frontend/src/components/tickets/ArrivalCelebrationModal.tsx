"use client";

import { useEffect, useRef } from "react";
import { Bus, CheckCircle2, MapPin, Sparkles, X } from "lucide-react";

const CELEBRATED_STORAGE_PREFIX = "fbus:arrival-celebrated:";

export function hasTicketCelebrated(ticketId: string): boolean {
  if (typeof window === "undefined" || !ticketId) return false;
  try {
    return window.localStorage.getItem(`${CELEBRATED_STORAGE_PREFIX}${ticketId}`) === "1";
  } catch {
    return false;
  }
}

export function markTicketCelebrated(ticketId: string): void {
  if (typeof window === "undefined" || !ticketId) return;
  try {
    window.localStorage.setItem(`${CELEBRATED_STORAGE_PREFIX}${ticketId}`, "1");
  } catch {
    // Ignore storage quota / private mode failures
  }
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
  gravity: number;
  shape: "spark" | "ribbon";
  rotation: number;
  vRot: number;
}

const FIREWORK_COLORS = [
  "#F37021", // FPT Orange
  "#005AAB", // FPT Blue
  "#00A651", // FPT Green
  "#F59E0B", // Warm Gold
  "#FB7185", // Celebration Rose
  "#38BDF8", // Sky Spark
] as const;

export interface ArrivalCelebrationModalProps {
  open: boolean;
  destinationName: string;
  originName?: string | null;
  vehicleCode?: string | null;
  onClose: () => void;
}

export function ArrivalCelebrationModal({
  open,
  destinationName,
  originName,
  vehicleCode,
  onClose,
}: ArrivalCelebrationModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  // 60fps HTML5 Canvas fireworks + confetti celebration (respects prefers-reduced-motion)
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: FireworkParticle[] = [];

    const spawnBurst = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.4 + Math.random() * 5.6;
        const isRibbon = Math.random() < 0.45;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.4,
          size: isRibbon ? 6 + Math.random() * 5 : 2.5 + Math.random() * 2.5,
          color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)],
          alpha: 1,
          decay: isRibbon ? 0.008 + Math.random() * 0.007 : 0.014 + Math.random() * 0.01,
          gravity: isRibbon ? 0.075 : 0.11,
          shape: isRibbon ? "ribbon" : "spark",
          rotation: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.22,
        });
      }
    };

    const launchWave = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      spawnBurst(w * (0.22 + Math.random() * 0.56), h * (0.18 + Math.random() * 0.3), 46);
    };

    // Initial celebratory triple-burst
    const w0 = window.innerWidth;
    const h0 = window.innerHeight;
    spawnBurst(w0 * 0.3, h0 * 0.28, 52);
    spawnBurst(w0 * 0.7, h0 * 0.28, 52);
    spawnBurst(w0 * 0.5, h0 * 0.2, 60);

    let waveCount = 0;
    const waveTimer = window.setInterval(() => {
      waveCount += 1;
      if (waveCount > 5) {
        window.clearInterval(waveTimer);
        return;
      }
      launchWave();
    }, 850);

    let rafId = 0;
    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + p.gravity;
        p.alpha -= p.decay;
        p.rotation += p.vRot;

        if (p.alpha <= 0.01 || p.y > window.innerHeight + 40) {
          particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.fillStyle = p.color;
        ctx.translate(p.x, p.y);
        if (p.shape === "ribbon") {
          ctx.rotate(p.rotation);
          ctx.fillRect(-p.size * 0.6, -p.size * 0.28, p.size * 1.2, p.size * 0.56);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearInterval(waveTimer);
      window.removeEventListener("resize", resize);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fbus-arrival-celebration-title"
      className="fixed inset-0 z-[80] flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#0F172A]/55 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Fireworks canvas layer */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[81] h-full w-full"
      />

      {/* Celebration card */}
      <div className="relative z-[82] w-full max-w-md overflow-hidden rounded-3xl border border-orange-200/80 bg-white p-6 text-center shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo chúc mừng"
          className="absolute right-3 top-3 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-[#F37021] to-[#EA580C] text-white shadow-lg shadow-orange-500/25">
          <Sparkles className="h-8 w-8" strokeWidth={2} aria-hidden="true" />
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Đã đến điểm đến an toàn</span>
        </div>

        <h2
          id="fbus-arrival-celebration-title"
          className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[#0F172A]"
        >
          Chúc mừng bạn đã đến nơi!
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Xe buýt F-BUS đã đưa bạn tới điểm xuống dự kiến. Vui lòng kiểm tra kỹ hành lý cá nhân
          trước khi xuống xe.
        </p>

        <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-left text-xs">
          <div className="flex items-center gap-2 font-bold text-[#0F172A]">
            <MapPin className="h-4 w-4 shrink-0 text-[#F37021]" aria-hidden="true" />
            <span className="truncate">{destinationName}</span>
          </div>
          {(originName || vehicleCode) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-slate-500">
              {vehicleCode && (
                <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700">
                  <Bus className="h-3.5 w-3.5 text-[#F37021]" aria-hidden="true" />
                  Xe {vehicleCode}
                </span>
              )}
              {originName && <span>· Từ {originName}</span>}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#F37021] px-5 py-2.5 font-[family-name:var(--font-ui)] text-sm font-bold text-white shadow-sm transition hover:bg-[#DC5F14]"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Hoàn tất</span>
        </button>
      </div>
    </div>
  );
}
