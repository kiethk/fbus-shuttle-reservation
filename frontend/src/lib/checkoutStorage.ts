import type { CheckoutSessionRecord } from "@/types/student";

const KEY_PREFIX = "fbus_checkout_";

function getKey(orderCode: number | string): string {
  return `${KEY_PREFIX}${orderCode}`;
}

export function saveCheckoutSession(record: CheckoutSessionRecord): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(getKey(record.orderCode), JSON.stringify(record));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadCheckoutSession(
  orderCode: number | string,
): CheckoutSessionRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(getKey(orderCode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CheckoutSessionRecord;
    if (!parsed || Number(parsed.orderCode) !== Number(orderCode)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearCheckoutSession(orderCode: number | string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(getKey(orderCode));
  } catch {
    // Ignore storage errors
  }
}
