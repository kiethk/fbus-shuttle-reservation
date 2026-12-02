"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, RefreshCw } from "lucide-react";

interface Html5QrcodeInstance {
  start: (
    cameraIdOrConfig: string | { facingMode: "environment" | "user" },
    config: { fps?: number; qrbox?: { width: number; height: number } },
    onSuccess: (decodedText: string) => void,
    onFailure?: (errorMessage: string) => void,
  ) => Promise<null | void>;
  stop: () => Promise<void>;
  clear: () => void;
}

export function QrScannerBox({
  disabled = false,
  onScan,
}: {
  disabled?: boolean;
  onScan: (decodedText: string) => void;
}) {
  const rawId = useId();
  const elementId = `fbus-qr-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const scannerRef = useRef<Html5QrcodeInstance | null>(null);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraError, setCameraError] = useState("");

  async function stopScanner() {
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst) {
      try {
        await inst.stop();
      } catch {
        // ignore if already stopped
      }
      try {
        inst.clear();
      } catch {
        // ignore cleanup error
      }
    }
    setActive(false);
  }

  async function startScanner(mode: "environment" | "user" = facingMode) {
    if (disabled || starting) return;
    setCameraError("");
    setStarting(true);
    try {
      await stopScanner();
      const { Html5Qrcode } = await import("html5-qrcode");
      const qr = new Html5Qrcode(elementId) as unknown as Html5QrcodeInstance;
      scannerRef.current = qr;
      await qr.start(
        { facingMode: mode },
        { fps: 10, qrbox: { width: 210, height: 210 } },
        (decodedText) => {
          const clean = decodedText.trim();
          const now = Date.now();
          if (
            clean &&
            (clean !== lastScanRef.current.code || now - lastScanRef.current.at > 2000)
          ) {
            lastScanRef.current = { code: clean, at: now };
            onScanRef.current(clean);
          }
        },
        () => {
          // ignore per-frame decode misses
        },
      );
      setActive(true);
    } catch (err) {
      await stopScanner();
      setCameraError(
        err instanceof Error
          ? `Không thể bật camera (${err.message}). Hãy cấp quyền Camera hoặc dùng ô nhập mã vé dự phòng bên dưới.`
          : "Không thể truy cập camera trên thiết bị này.",
      );
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => {
    return () => {
      const inst = scannerRef.current;
      scannerRef.current = null;
      if (inst) {
        inst
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              inst.clear();
            } catch {
              // ignore
            }
          });
      }
    };
  }, []);

  async function toggleFacing() {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    if (active) {
      await startScanner(next);
    }
  }

  return (
    <div className="liquid-glass rounded-2xl p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              active ? "animate-pulse bg-emerald-500" : "bg-slate-400"
            }`}
          />
          <span className="text-xs font-bold text-[#191c1e]">
            {active ? "Camera QR đang bật" : "Camera Quét QR (html5-qrcode)"}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleFacing}
            disabled={disabled || starting}
            title="Đổi camera trước/sau"
            className="liquid-glass-subtle inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-[#565E74] hover:text-[#191c1e] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{facingMode === "environment" ? "Cam sau" : "Cam trước"}</span>
          </button>

          <button
            type="button"
            onClick={() => (active ? stopScanner() : startScanner(facingMode))}
            disabled={disabled || starting}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
              active
                ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "liquid-glass-orange text-white"
            }`}
          >
            {active ? (
              <>
                <CameraOff className="h-3.5 w-3.5" />
                <span>Tắt Camera</span>
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" />
                <span>{starting ? "Đang bật..." : "Bật Camera QR"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Viewfinder */}
      <div className="relative flex min-h-[230px] items-center justify-center overflow-hidden rounded-2xl bg-[#0F172A] text-white">
        <div id={elementId} className="w-full" />

        {!active && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-5 text-center">
            <div className="relative flex h-36 w-36 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              {/* Glowing FPT Orange corner brackets */}
              <span className="absolute left-0 top-0 h-5 w-5 rounded-tl-xl border-l-2 border-t-2 border-[#F37021]" />
              <span className="absolute right-0 top-0 h-5 w-5 rounded-tr-xl border-r-2 border-t-2 border-[#F37021]" />
              <span className="absolute bottom-0 left-0 h-5 w-5 rounded-bl-xl border-b-2 border-l-2 border-[#F37021]" />
              <span className="absolute bottom-0 right-0 h-5 w-5 rounded-br-xl border-b-2 border-r-2 border-[#F37021]" />
              <div className="animate-scan absolute inset-x-3 h-0.5 bg-gradient-to-r from-transparent via-[#F37021] to-transparent" />
              <Camera className="h-8 w-8 text-white/40" />
            </div>
            <p className="mt-3 text-xs font-medium text-slate-300">
              Bấm <strong className="text-[#F37021]">Bật Camera QR</strong> để quét mã vé tại cửa
              xe
            </p>
          </div>
        )}
      </div>

      {cameraError && (
        <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
          {cameraError}
        </p>
      )}
    </div>
  );
}
