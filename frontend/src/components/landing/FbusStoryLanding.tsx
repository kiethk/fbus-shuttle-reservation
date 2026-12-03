"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getStoredUser, getToken } from "@/lib/api";
import { type CameraPresetKey, FbusStoryCanvas } from "./FbusStoryCanvas";

interface SceneMeta {
  id: string;
  num: string;
  name: string;
  scrubLabel: string;
  watermark: string;
}

const SCENES: readonly SceneMeta[] = [
  { id: "scene-0", num: "01 / 05", name: "KHỞI HÀNH", scrubLabel: "01 Tổng quan", watermark: "F-BUS" },
  { id: "scene-1", num: "02 / 05", name: "ĐẶT CHỖ", scrubLabel: "02 Đặt chỗ", watermark: "0 OVERBOOK" },
  { id: "scene-2", num: "03 / 05", name: "GPS 60FPS", scrubLabel: "03 GPS 60fps", watermark: "GPS-BUS" },
  { id: "scene-3", num: "04 / 05", name: "QUÉT QR", scrubLabel: "04 Quét QR", watermark: "BOARDING" },
  { id: "scene-4", num: "05 / 05", name: "QUẢN TRỊ", scrubLabel: "05 Quản trị", watermark: "FPTU" },
];

const CAMERA_PRESET_BUTTONS: { key: CameraPresetKey; label: string }[] = [
  { key: "hero", label: "Góc tổng quan" },
  { key: "cabin", label: "Khoang ghế" },
  { key: "route", label: "Bản đồ tuyến" },
  { key: "door", label: "Cửa quét QR" },
];

export function FbusStoryLanding() {
  const [activeScene, setActiveScene] = useState(0);
  const [watermarkText, setWatermarkText] = useState(SCENES[0].watermark);
  const [watermarkSwitching, setWatermarkSwitching] = useState(false);

  const [cameraOverride, setCameraOverride] = useState<CameraPresetKey | null>(null);
  const [cutawayOpen, setCutawayOpen] = useState(false);
  const [doorOpen, setDoorOpen] = useState(false);
  const [isRushHour, setIsRushHour] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [autoIdleFloat, setAutoIdleFloat] = useState(true);
  const [tweaksOpen, setTweaksOpen] = useState(false);

  // Role-aware CTA destination (protects existing auth flow!)
  const [primaryHref, setPrimaryHref] = useState("/login");
  const [primaryLabel, setPrimaryLabel] = useState("Đăng nhập →");
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const topProgressRef = useRef<HTMLSpanElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const railDotRef = useRef<HTMLDivElement | null>(null);
  const heroBottomRef = useRef<HTMLDivElement | null>(null);
  const activeSceneRef = useRef(0);
  const wmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const token = getToken();
    const user = getStoredUser();
    if (token && user) {
      setIsLoggedIn(true);
      if (user.role === "ADMIN") {
        setPrimaryHref("/admin");
        setPrimaryLabel("Vào trang Admin →");
      } else if (user.role === "COORDINATOR") {
        setPrimaryHref("/coordinator");
        setPrimaryLabel("Vào Điều phối →");
      } else {
        setPrimaryHref("/trips");
        setPrimaryLabel("Đặt chuyến ngay →");
      }
    }
  }, []);

  const syncScene = useCallback((idx: number, immediate = false) => {
    activeSceneRef.current = idx;
    setActiveScene(idx);

    const nextWatermark = SCENES[idx].watermark;
    if (immediate) {
      setWatermarkText(nextWatermark);
      setWatermarkSwitching(false);
    } else {
      if (wmTimerRef.current !== null) window.clearTimeout(wmTimerRef.current);
      setWatermarkSwitching(true);
      wmTimerRef.current = window.setTimeout(() => {
        setWatermarkText(nextWatermark);
        setWatermarkSwitching(false);
      }, 170);
    }

    setCutawayOpen(idx === 1);
    setDoorOpen(idx === 3);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const norm = Math.min(1, Math.max(0, window.scrollY / max));

      if (topProgressRef.current) {
        topProgressRef.current.style.transform = `scaleX(${Math.max(0.05, norm)})`;
      }
      if (railFillRef.current) {
        railFillRef.current.style.transform = `scaleY(${norm})`;
      }
      if (railDotRef.current) {
        const frameH = Math.max(1, window.innerHeight - 88);
        railDotRef.current.style.transform = `translateY(${(norm * (frameH - 9)).toFixed(1)}px)`;
      }
      if (heroBottomRef.current) {
        const fadeOut = Math.max(0, 1 - window.scrollY / (window.innerHeight * 0.28));
        heroBottomRef.current.style.opacity = fadeOut.toFixed(3);
        heroBottomRef.current.style.pointerEvents = fadeOut < 0.08 ? "none" : "auto";
      }

      const idx = Math.min(SCENES.length - 1, Math.max(0, Math.round(norm * (SCENES.length - 1))));
      if (idx !== activeSceneRef.current) {
        syncScene(idx, false);
      }
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
      if (wmTimerRef.current !== null) window.clearTimeout(wmTimerRef.current);
    };
  }, [syncScene]);

  const jumpToScene = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const targetY = Math.max(0, window.scrollY + el.getBoundingClientRect().top);
    window.scrollTo({ top: targetY, behavior: "smooth" });
  };

  const handleClearOverride = useCallback(() => {
    setCameraOverride(null);
  }, []);

  const handleSelectPreset = (key: CameraPresetKey) => {
    setCameraOverride(key);
    setCutawayOpen(key === "cabin");
    setDoorOpen(key === "door");
  };

  const currentSceneMeta = SCENES[activeScene];

  return (
    <div className="relative min-h-[100dvh] overflow-x-clip bg-white font-[family-name:var(--font-public-sans)] text-[#0F172A]">
      {/* Architectural Blueprint Grid Frame + Left Live Progress Rail */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-[clamp(16px,3vw,40px)] top-16 bottom-6 z-[5] border-x border-[#E2E8F0] transition-opacity duration-300 ${
          showGrid ? "opacity-100" : "opacity-0"
        }`}
      >
        <span className="absolute -top-1.5 -left-1.5 h-3 w-3 text-[#94A3B8] before:absolute before:top-0 before:bottom-0 before:left-[5px] before:w-px before:bg-current after:absolute after:top-[5px] after:right-0 after:left-0 after:h-px after:bg-current" />
        <span className="absolute -top-1.5 -right-1.5 h-3 w-3 text-[#94A3B8] before:absolute before:top-0 before:bottom-0 before:left-[5px] before:w-px before:bg-current after:absolute after:top-[5px] after:right-0 after:left-0 after:h-px after:bg-current" />
        <span className="absolute -bottom-1.5 -left-1.5 h-3 w-3 text-[#94A3B8] before:absolute before:top-0 before:bottom-0 before:left-[5px] before:w-px before:bg-current after:absolute after:top-[5px] after:right-0 after:left-0 after:h-px after:bg-current" />
        <span className="absolute -right-1.5 -bottom-1.5 h-3 w-3 text-[#94A3B8] before:absolute before:top-0 before:bottom-0 before:left-[5px] before:w-px before:bg-current after:absolute after:top-[5px] after:right-0 after:left-0 after:h-px after:bg-current" />

        <div className="absolute top-0 bottom-0 -left-px w-[2px]">
          <div
            ref={railFillRef}
            className="h-full w-full origin-top scale-y-0 bg-[#F37021] will-change-transform"
          />
          <div
            ref={railDotRef}
            className="absolute top-0 -left-[4px] h-[9px] w-[9px] rounded-full border-2 border-white bg-[#F37021] shadow-[0_0_0_1px_#F37021] will-change-transform"
          />
        </div>
      </div>

      {/* Clear Studio Watermark in Open Upper Sky */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-[clamp(16px,3vw,40px)] top-[74px] z-[1] flex justify-center overflow-hidden select-none"
      >
        <span
          className={`font-[family-name:var(--font-jakarta)] text-[clamp(3rem,8.2vw,6.2rem)] leading-[0.96] font-extrabold tracking-[-0.04em] whitespace-nowrap text-[#0F172A] transition-all duration-300 ${
            watermarkSwitching ? "-translate-y-3 opacity-0" : "translate-y-0 opacity-[0.11]"
          }`}
        >
          {watermarkText}
        </span>
      </div>

      {/* Persistent Showroom Three.js 3D F-BUS Stage */}
      <FbusStoryCanvas
        activeSceneIndex={activeScene}
        cameraOverride={cameraOverride}
        onClearCameraOverride={handleClearOverride}
        cutawayOpen={cutawayOpen}
        doorOpen={doorOpen}
        isRushHour={isRushHour}
        autoIdleFloat={autoIdleFloat}
      />

      {/* Minimal Pure White Topbar */}
      <header className="fixed inset-x-0 top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E2E8F0] bg-white/90 px-[clamp(16px,3vw,40px)] backdrop-blur-md">
        <button
          type="button"
          onClick={() => jumpToScene("scene-0")}
          aria-label="F-BUS Trang chủ"
          className="flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F37021]"
        >
          <img
            src="/brand/fbus-logo.png"
            alt="F-BUS FPTU Student Shuttle"
            className="h-7 w-auto object-contain"
          />
        </button>

        <div className="hidden items-center gap-2.5 font-mono text-xs tracking-[0.04em] text-[#64748B] uppercase tabular-nums md:flex">
          <strong className="font-semibold text-[#F37021]">{currentSceneMeta.num}</strong>
          <span>{currentSceneMeta.name}</span>
          <span aria-hidden="true" className="h-[2px] w-16 overflow-hidden bg-[#E2E8F0]">
            <span
              ref={topProgressRef}
              className="block h-full w-full origin-left scale-x-[0.05] bg-[#F37021]"
            />
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {!isLoggedIn && (
            <Link
              href="/register"
              className="hidden min-h-[40px] items-center rounded-full border border-[#CBD5E1] bg-white/85 px-4 text-[13px] font-semibold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021] sm:inline-flex"
            >
              Đăng ký SV
            </Link>
          )}
          <Link
            href={primaryHref}
            className="inline-flex min-h-[40px] items-center rounded-full bg-[#F37021] px-4.5 text-[13px] font-semibold whitespace-nowrap text-white transition hover:bg-[#DC5F14] active:translate-y-px"
          >
            {primaryLabel}
          </Link>
        </div>
      </header>

      {/* 5 Ultra-Clean Storytelling Chapters */}
      <main className="pointer-events-none relative z-10">
        {/* 01: HERO */}
        <section
          id="scene-0"
          className="relative flex min-h-[100dvh] flex-col justify-between px-[calc(clamp(16px,3vw,40px)+clamp(16px,3vw,44px))] pt-[88px] pb-[110px]"
        >
          <div className="flex items-center justify-between font-mono text-[12px] tracking-[0.05em] text-[#64748B] uppercase tabular-nums">
            <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
              <span className="h-[7px] w-[7px] animate-pulse rounded-full bg-[#16A34A]" />
              18 XE · 10 CẶP TUYẾN TP. THỦ ĐỨC
            </span>
            <span className="hidden sm:inline">KÉO ĐỂ XOAY XE 3D · CUỘN ĐỂ XEM</span>
          </div>

          <div
            ref={heroBottomRef}
            className="pointer-events-auto grid grid-cols-1 items-end gap-7 border-t border-[#E2E8F0] pt-5 lg:grid-cols-[1.15fr_0.85fr]"
          >
            <h1 className="font-[family-name:var(--font-jakarta)] text-[clamp(2.1rem,4.2vw,3.6rem)] leading-[1.06] font-extrabold tracking-[-0.03em] text-pretty text-[#0F172A]">
              Một chạm.
              <br />
              <span className="text-[#F37021]">Đúng chuyến F-Bus.</span>
            </h1>

            <div className="flex max-w-[400px] flex-col items-start gap-4 lg:justify-self-end">
              <p className="text-[15px] leading-relaxed text-pretty text-[#64748B]">
                Đặt chỗ 0 Overbooking, điểm danh QR tại cửa xe và bản đồ GPS 60fps dành riêng cho
                sinh viên FPTU.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => jumpToScene("scene-1")}
                  className="inline-flex min-h-[42px] items-center rounded-full bg-[#0F172A] px-5 text-[13px] font-semibold text-white transition hover:bg-[#F37021] active:translate-y-px"
                >
                  Khám phá chức năng ↓
                </button>
                <Link
                  href={primaryHref}
                  className="inline-flex min-h-[42px] items-center rounded-full border border-[#CBD5E1] bg-white/85 px-4.5 text-[13px] font-semibold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021]"
                >
                  {isLoggedIn ? "Mở ứng dụng" : "Đăng nhập Demo"}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 02: STUDENT — BOOKING & PAYOS */}
        <section
          id="scene-1"
          className="relative flex min-h-[100dvh] flex-col justify-center px-[calc(clamp(16px,3vw,40px)+clamp(16px,3vw,44px))] pt-[88px] pb-[110px]"
        >
          <div className="flex w-full justify-end">
            <article
              className={`pointer-events-auto w-full max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white/85 p-7 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.14)] backdrop-blur-lg transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                activeScene === 1
                  ? "translate-y-0 scale-100 opacity-100"
                  : "translate-y-7 scale-[0.985] opacity-0"
              }`}
            >
              <span className="mb-2.5 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#F37021] uppercase">
                02 / SINH VIÊN · ĐẶT CHỖ
              </span>
              <h2 className="mb-2 font-[family-name:var(--font-jakarta)] text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.08] font-extrabold tracking-[-0.03em] text-pretty">
                Không bao giờ lố ghế cuối.
              </h2>
              <p className="mb-5 text-sm text-pretty text-[#64748B]">
                Xác thực 1 MSSV – 1 Email, giữ ghế chính xác từng giây.
              </p>

              <div className="border-t border-[#E2E8F0]">
                {[
                  { name: "0 Overbooking", desc: "SELECT ... FOR UPDATE", mono: true },
                  { name: "Hàng chờ FIFO", desc: "Tự đôn hạng #1 khi có hủy", mono: false },
                  { name: "PayOS & Ví F-BUS", desc: "50k/tháng · 15k/tuần · 7k/lẻ", mono: true },
                ].map((row, idx) => (
                  <div
                    key={row.name}
                    style={{ transitionDelay: activeScene === 1 ? `${90 + idx * 75}ms` : "0ms" }}
                    className={`flex items-baseline justify-between gap-4 border-b border-[#E2E8F0] py-3.5 transition-all duration-500 hover:pl-1.5 ${
                      activeScene === 1 ? "translate-x-0 opacity-100" : "translate-x-2.5 opacity-0"
                    }`}
                  >
                    <span className="text-sm font-bold whitespace-nowrap text-[#0F172A]">
                      {row.name}
                    </span>
                    <span
                      className={`text-right text-[13px] text-[#64748B] ${
                        row.mono ? "font-mono tabular-nums" : ""
                      }`}
                    >
                      {row.desc}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-pressed={cutawayOpen}
                  onClick={() => setCutawayOpen((v) => !v)}
                  className={`min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition ${
                    cutawayOpen
                      ? "border-[#F37021] bg-[#F37021]/10 text-[#F37021]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#F37021]"
                  }`}
                >
                  {cutawayOpen ? "Đóng nóc xe" : "Mở nóc xem khoang ghế"}
                </button>
                <span className="font-mono text-xs text-[#64748B] tabular-nums">
                  <strong className="text-[#0F172A]">45/45</strong> khóa an toàn
                </span>
              </div>
            </article>
          </div>
        </section>

        {/* 03: GPS-BUS — 60FPS TELEMETRY */}
        <section
          id="scene-2"
          className="relative flex min-h-[100dvh] flex-col justify-center px-[calc(clamp(16px,3vw,40px)+clamp(16px,3vw,44px))] pt-[88px] pb-[110px]"
        >
          <div className="flex w-full justify-start">
            <article
              className={`pointer-events-auto w-full max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white/85 p-7 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.14)] backdrop-blur-lg transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                activeScene === 2
                  ? "translate-y-0 scale-100 opacity-100"
                  : "translate-y-7 scale-[0.985] opacity-0"
              }`}
            >
              <span className="mb-2.5 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#F37021] uppercase">
                03 / GPS-BUS · BẢN ĐỒ 60FPS
              </span>
              <h2 className="mb-2 font-[family-name:var(--font-jakarta)] text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.08] font-extrabold tracking-[-0.03em] text-pretty">
                Thấy xe chạy theo thời gian thực.
              </h2>
              <p className="mb-5 text-sm text-pretty text-[#64748B]">
                Định vị MapLibre bám sát đường thật toàn cụm TP. Thủ Đức.
              </p>

              <div className="border-t border-[#E2E8F0]">
                {[
                  { name: "29 tuyến OSRM", desc: "FB-01 → FB-09 · 0ms offline", mono: false },
                  { name: "Cảnh báo tức thời", desc: "Kẹt xe <12km/h · Xăng <15%", mono: true },
                  { name: "Nhúng /embed", desc: "Đồng bộ Redis & postMessage", mono: false },
                ].map((row, idx) => (
                  <div
                    key={row.name}
                    style={{ transitionDelay: activeScene === 2 ? `${90 + idx * 75}ms` : "0ms" }}
                    className={`flex items-baseline justify-between gap-4 border-b border-[#E2E8F0] py-3.5 transition-all duration-500 hover:pl-1.5 ${
                      activeScene === 2 ? "translate-x-0 opacity-100" : "translate-x-2.5 opacity-0"
                    }`}
                  >
                    <span className="text-sm font-bold whitespace-nowrap text-[#0F172A]">
                      {row.name}
                    </span>
                    <span
                      className={`text-right text-[13px] text-[#64748B] ${
                        row.mono ? "font-mono tabular-nums" : ""
                      }`}
                    >
                      {row.desc}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-pressed={isRushHour}
                  onClick={() => setIsRushHour((v) => !v)}
                  className={`min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition ${
                    isRushHour
                      ? "border-[#DC2626] bg-[#DC2626]/10 text-[#DC2626]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#F37021]"
                  }`}
                >
                  {isRushHour ? "Trở về bình thường" : "Thử giờ cao điểm 07:15"}
                </button>
                <span className="font-mono text-xs text-[#64748B] tabular-nums">
                  {isRushHour ? (
                    <>
                      <strong className="text-[#DC2626]">8.4 km/h</strong> · Kẹt xe
                    </>
                  ) : (
                    <>
                      <strong className="text-[#0F172A]">36.0 km/h</strong> · Thông thoáng
                    </>
                  )}
                </span>
              </div>
            </article>
          </div>
        </section>

        {/* 04: COORDINATOR — QR BOARDING */}
        <section
          id="scene-3"
          className="relative flex min-h-[100dvh] flex-col justify-center px-[calc(clamp(16px,3vw,40px)+clamp(16px,3vw,44px))] pt-[88px] pb-[110px]"
        >
          <div className="flex w-full justify-end">
            <article
              className={`pointer-events-auto w-full max-w-[420px] rounded-2xl border border-[#E2E8F0] bg-white/85 p-7 shadow-[0_20px_50px_-28px_rgba(15,23,42,0.14)] backdrop-blur-lg transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                activeScene === 3
                  ? "translate-y-0 scale-100 opacity-100"
                  : "translate-y-7 scale-[0.985] opacity-0"
              }`}
            >
              <span className="mb-2.5 block font-mono text-[11px] font-semibold tracking-[0.06em] text-[#F37021] uppercase">
                04 / ĐIỀU PHỐI · ĐIỂM DANH QR
              </span>
              <h2 className="mb-2 font-[family-name:var(--font-jakarta)] text-[clamp(1.5rem,2.5vw,2rem)] leading-[1.08] font-extrabold tracking-[-0.03em] text-pretty">
                Quét mã lên xe. Chốt chuyến gọn.
              </h2>
              <p className="mb-5 text-sm text-pretty text-[#64748B]">
                Kiểm soát cửa xe bằng mã FBUS-XXXX và 4 mốc Cut-off rõ ràng.
              </p>

              <div className="border-t border-[#E2E8F0]">
                {[
                  { name: "Quét QR chống nhầm", desc: "Khóa cứng 6 trạng thái vé", mono: false },
                  { name: "Mốc Cut-off tự động", desc: "T-60p · T-30p · T-15p", mono: true },
                  { name: "Vớt khách & Chốt sổ", desc: "Waitlist · Walk-in → DEPARTED", mono: false },
                ].map((row, idx) => (
                  <div
                    key={row.name}
                    style={{ transitionDelay: activeScene === 3 ? `${90 + idx * 75}ms` : "0ms" }}
                    className={`flex items-baseline justify-between gap-4 border-b border-[#E2E8F0] py-3.5 transition-all duration-500 hover:pl-1.5 ${
                      activeScene === 3 ? "translate-x-0 opacity-100" : "translate-x-2.5 opacity-0"
                    }`}
                  >
                    <span className="text-sm font-bold whitespace-nowrap text-[#0F172A]">
                      {row.name}
                    </span>
                    <span
                      className={`text-right text-[13px] text-[#64748B] ${
                        row.mono ? "font-mono tabular-nums" : ""
                      }`}
                    >
                      {row.desc}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  aria-pressed={doorOpen}
                  onClick={() => setDoorOpen((v) => !v)}
                  className={`min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition ${
                    doorOpen
                      ? "border-[#F37021] bg-[#F37021]/10 text-[#F37021]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#F37021]"
                  }`}
                >
                  {doorOpen ? "Cửa lên xe: Đang mở" : "Mở cửa quét QR"}
                </button>
                <span className="font-mono text-xs font-semibold text-[#16A34A] tabular-nums">
                  QR READY
                </span>
              </div>
            </article>
          </div>
        </section>

        {/* 05: ADMIN & STUDIO VIEWER */}
        <section
          id="scene-4"
          className="relative flex min-h-[100dvh] flex-col justify-between px-[calc(clamp(16px,3vw,40px)+clamp(16px,3vw,44px))] pt-[88px] pb-[110px]"
        >
          <div className="flex items-center justify-between font-mono text-[12px] tracking-[0.05em] text-[#64748B] uppercase tabular-nums">
            <span>05 / QUẢN TRỊ &amp; TRẢI NGHIỆM</span>
            <span className="hidden sm:inline">FPT UNIVERSITY · KHU CNC TP. THỦ ĐỨC</span>
          </div>

          <div
            className={`pointer-events-auto grid grid-cols-1 items-end gap-7 border-t border-[#E2E8F0] pt-5 transition-all duration-500 lg:grid-cols-[1fr_auto] ${
              activeScene === 4 ? "translate-y-0 opacity-100" : "translate-y-5 opacity-0"
            }`}
          >
            <div>
              <div className="mb-3.5 flex flex-wrap gap-1.5" role="group" aria-label="Góc nhìn xe 3D">
                {CAMERA_PRESET_BUTTONS.map((preset) => {
                  const selected =
                    cameraOverride === preset.key ||
                    (cameraOverride === null && preset.key === "hero");
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleSelectPreset(preset.key)}
                      className={`min-h-[34px] rounded-full border px-3 text-xs font-semibold transition ${
                        selected
                          ? "border-[#F37021] bg-[#F37021]/10 text-[#F37021]"
                          : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#F37021]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <h2 className="font-[family-name:var(--font-jakarta)] text-[clamp(1.8rem,3.2vw,2.65rem)] leading-[1.08] font-extrabold tracking-[-0.03em] text-pretty">
                Vận hành minh bạch cho cả 3 vai trò.
              </h2>

              <div className="mt-3.5 flex flex-wrap gap-2">
                {["Đối soát PayOS", "3-Strike & Duyệt mở khóa", "Audit Log toàn trình"].map(
                  (pill) => (
                    <span
                      key={pill}
                      className="rounded-full border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                    >
                      {pill}
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="flex flex-col items-start gap-2.5 lg:items-end">
              <Link
                href={primaryHref}
                className="inline-flex min-h-[46px] items-center rounded-full bg-[#F37021] px-6 text-sm font-semibold whitespace-nowrap text-white transition hover:bg-[#DC5F14] active:translate-y-px"
              >
                {isLoggedIn ? primaryLabel : "Trải nghiệm F-BUS ngay →"}
              </Link>
              <button
                type="button"
                onClick={() => jumpToScene("scene-0")}
                className="inline-flex min-h-[40px] items-center rounded-full border border-[#CBD5E1] bg-white/85 px-4 text-[13px] font-semibold text-[#0F172A] transition hover:border-[#F37021] hover:text-[#F37021]"
              >
                Quay lại đầu trang ↑
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Bottom Floating Chapter Scrubber */}
      <nav
        aria-label="Chuyển nhanh chức năng"
        className="fixed bottom-5 left-3 right-[92px] z-30 flex items-center justify-between gap-0.5 overflow-x-auto rounded-full border border-[#E2E8F0] bg-white/92 p-1 shadow-[0_12px_32px_-16px_rgba(15,23,42,0.18)] backdrop-blur-md md:right-auto md:left-1/2 md:-translate-x-1/2"
      >
        {SCENES.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            aria-current={activeScene === idx ? "step" : undefined}
            onClick={() => jumpToScene(s.id)}
            className={`min-h-[36px] rounded-full px-3 text-xs font-semibold whitespace-nowrap transition ${
              activeScene === idx
                ? "bg-[#0F172A] text-white"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            {s.scrubLabel}
          </button>
        ))}
      </nav>

      {/* Hidden-When-Closed Tweaks Panel */}
      <button
        type="button"
        aria-expanded={tweaksOpen}
        aria-controls="fbus-tweaks-panel"
        onClick={() => setTweaksOpen((v) => !v)}
        className="fixed right-[clamp(16px,3vw,40px)] bottom-5 z-35 min-h-[40px] rounded-full border border-[#CBD5E1] bg-white/92 px-3.5 text-xs font-semibold text-[#0F172A] backdrop-blur-md transition hover:border-[#F37021] hover:text-[#F37021]"
      >
        Tweaks
      </button>

      {tweaksOpen && (
        <section
          id="fbus-tweaks-panel"
          aria-label="Tùy chỉnh sân khấu 3D"
          className="fixed right-[clamp(16px,3vw,40px)] bottom-[72px] z-35 flex w-[248px] flex-col gap-3.5 rounded-2xl border border-[#CBD5E1] bg-white p-4 shadow-[0_20px_44px_-20px_rgba(15,23,42,0.2)]"
        >
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2 text-[13px] font-bold">
            <span>Tweaks</span>
            <button
              type="button"
              onClick={() => setTweaksOpen(false)}
              className="rounded-full border border-[#E2E8F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#64748B] hover:border-[#F37021] hover:text-[#F37021]"
            >
              Đóng
            </button>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.05em] text-[#64748B] uppercase">
              Khung lưới kiến trúc
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={showGrid}
                onClick={() => setShowGrid(true)}
                className={`min-h-[34px] rounded-lg border text-xs font-semibold ${
                  showGrid
                    ? "border-[#F37021] bg-[#F37021] text-white"
                    : "border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                Hiện
              </button>
              <button
                type="button"
                aria-pressed={!showGrid}
                onClick={() => setShowGrid(false)}
                className={`min-h-[34px] rounded-lg border text-xs font-semibold ${
                  !showGrid
                    ? "border-[#F37021] bg-[#F37021] text-white"
                    : "border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                Ẩn
              </button>
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-[11px] font-semibold tracking-[0.05em] text-[#64748B] uppercase">
              Tự động xoay nhẹ
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                aria-pressed={autoIdleFloat}
                onClick={() => setAutoIdleFloat(true)}
                className={`min-h-[34px] rounded-lg border text-xs font-semibold ${
                  autoIdleFloat
                    ? "border-[#F37021] bg-[#F37021] text-white"
                    : "border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                Bật
              </button>
              <button
                type="button"
                aria-pressed={!autoIdleFloat}
                onClick={() => setAutoIdleFloat(false)}
                className={`min-h-[34px] rounded-lg border text-xs font-semibold ${
                  !autoIdleFloat
                    ? "border-[#F37021] bg-[#F37021] text-white"
                    : "border-[#E2E8F0] text-[#64748B]"
                }`}
              >
                Tắt
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
