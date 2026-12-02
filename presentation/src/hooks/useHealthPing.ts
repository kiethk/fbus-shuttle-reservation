import { useCallback, useEffect, useRef, useState } from "react";

export type HealthStatus = "idle" | "checking" | "online" | "waking" | "offline";

export interface HealthPingState {
  status: HealthStatus;
  latencyMs: number | null;
  lastCheckedAt: string | null;
  note: string;
  ping: () => Promise<void>;
}

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  } catch {
    return new Date().toTimeString().slice(0, 8);
  }
}

export function useHealthPing(healthUrl: string): HealthPingState {
  const [status, setStatus] = useState<HealthStatus>("idle");
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [note, setNote] = useState<string>("Chưa kiểm tra — bấm để ping /api/health");

  const abortRef = useRef<AbortController | null>(null);
  const activeUrlRef = useRef<string>(healthUrl);

  // Reset cleanly when switching environment URL
  useEffect(() => {
    activeUrlRef.current = healthUrl;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setStatus("idle");
    setLatencyMs(null);
    setLastCheckedAt(null);
    setNote("Chưa kiểm tra — bấm để ping /api/health");

    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, [healthUrl]);

  const ping = useCallback(async () => {
    const targetUrl = healthUrl.trim();
    if (!targetUrl) return;

    if (abortRef.current) {
      abortRef.current.abort();
    }

    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("checking");
    setNote("Đang kết nối tới backend...");

    const startedAt = performance.now();
    let corsTimedOut = false;

    const corsTimer = window.setTimeout(() => {
      corsTimedOut = true;
      controller.abort();
    }, 8500);

    try {
      const response = await fetch(targetUrl, {
        method: "GET",
        mode: "cors",
        cache: "no-store",
        signal: controller.signal,
      });

      window.clearTimeout(corsTimer);
      if (activeUrlRef.current !== targetUrl) return;

      const elapsed = Math.max(1, Math.round(performance.now() - startedAt));
      setLatencyMs(elapsed);
      setLastCheckedAt(formatNowTime());

      if (response.ok) {
        setStatus("online");
        setNote(`Online · HTTP ${response.status} (${elapsed}ms)`);
      } else if (response.status === 502 || response.status === 503 || response.status === 504) {
        setStatus("waking");
        setNote(`Render đang khởi động (HTTP ${response.status}) — thử lại sau 10–15s`);
      } else {
        setStatus("online");
        setNote(`Server đã phản hồi (HTTP ${response.status}, ${elapsed}ms)`);
      }
      return;
    } catch {
      window.clearTimeout(corsTimer);
      if (activeUrlRef.current !== targetUrl) return;

      // If aborted because user switched URL or triggered another ping, bail quietly
      if (controller.signal.aborted && !corsTimedOut) {
        return;
      }

      if (corsTimedOut) {
        setStatus("waking");
        setLatencyMs(null);
        setLastCheckedAt(formatNowTime());
        setNote("Đã gửi tín hiệu đánh thức — Render đang cold-start (~20s)");
        return;
      }
    }

    // Fallback: CORS may be blocked by browser policy from preview/localhost -> probe via no-cors
    const fallbackController = new AbortController();
    abortRef.current = fallbackController;
    let fallbackTimedOut = false;

    const fallbackTimer = window.setTimeout(() => {
      fallbackTimedOut = true;
      fallbackController.abort();
    }, 7000);

    const fallbackStart = performance.now();
    try {
      await fetch(targetUrl, {
        method: "GET",
        mode: "no-cors",
        cache: "no-store",
        signal: fallbackController.signal,
      });

      window.clearTimeout(fallbackTimer);
      if (activeUrlRef.current !== targetUrl) return;

      const elapsed = Math.max(1, Math.round(performance.now() - fallbackStart));
      setStatus("waking");
      setLatencyMs(elapsed);
      setLastCheckedAt(formatNowTime());
      setNote(`Đã gửi tín hiệu đánh thức (${elapsed}ms · chế độ no-cors)`);
    } catch {
      window.clearTimeout(fallbackTimer);
      if (activeUrlRef.current !== targetUrl) return;
      if (fallbackController.signal.aborted && !fallbackTimedOut) {
        return;
      }

      setStatus(fallbackTimedOut ? "waking" : "offline");
      setLatencyMs(null);
      setLastCheckedAt(formatNowTime());
      setNote(
        fallbackTimedOut
          ? "Đã gửi tín hiệu đánh thức — server đang khởi động"
          : "Chưa phản hồi — kiểm tra kết nối hoặc khởi chạy backend"
      );
    }
  }, [healthUrl]);

  return {
    status,
    latencyMs,
    lastCheckedAt,
    note,
    ping,
  };
}
