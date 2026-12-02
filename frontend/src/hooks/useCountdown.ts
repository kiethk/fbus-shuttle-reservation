"use client";

import { useEffect, useState } from "react";
import { formatCountdown } from "@/lib/format";

function computeRemainingSeconds(expiresAt?: string | null): number {
  if (!expiresAt) return 0;
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / 1000));
}

export function useCountdown(expiresAt?: string | null) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    computeRemainingSeconds(expiresAt),
  );

  useEffect(() => {
    setSecondsLeft(computeRemainingSeconds(expiresAt));
    if (!expiresAt) return;

    const timer = setInterval(() => {
      const next = computeRemainingSeconds(expiresAt);
      setSecondsLeft(next);
      if (next <= 0) {
        clearInterval(timer);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [expiresAt]);

  return {
    secondsLeft,
    formatted: formatCountdown(secondsLeft),
    isExpired: Boolean(expiresAt) && secondsLeft <= 0,
  };
}
