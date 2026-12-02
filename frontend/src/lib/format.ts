export const VN_TIMEZONE = "Asia/Ho_Chi_Minh";

export function todayIsoVN(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: VN_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatTimeVN(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatDateVN(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: VN_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeVN(iso: string | Date): string {
  return `${formatTimeVN(iso)} · ${formatDateVN(iso)}`;
}

export function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}₫`;
}

export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const FPT_CAMPUS_HCMC =
  "Trường Đại học FPT TP. HCM, Lô E2a-7, Đường D1, Khu Công nghệ cao, Thủ Đức, TP. Hồ Chí Minh";

export interface MapsPlaceInput {
  name: string;
  kind?: "PICKUP_POINT" | "CAMPUS" | "METRO_STATION" | string;
  mapsUrl?: string | null;
}

function toMapsPlaceQuery(place: MapsPlaceInput): string {
  if (place.kind === "CAMPUS" || /fpt/i.test(place.name)) {
    return FPT_CAMPUS_HCMC;
  }
  if (place.mapsUrl) {
    try {
      const parsed = new URL(place.mapsUrl);
      const q = parsed.searchParams.get("q") || parsed.searchParams.get("query");
      if (q?.trim()) return q.trim();
    } catch {
      // Ignore malformed mapsUrl and fall back to place name.
    }
  }
  return /hồ chí minh|hcm|thủ đức/i.test(place.name)
    ? place.name
    : `${place.name}, TP. Hồ Chí Minh`;
}

/** Build a Google Maps Directions URL opening route from pickup to campus. */
export function buildDirectionsUrl(
  origin: MapsPlaceInput,
  destination: MapsPlaceInput,
): string {
  if (origin.mapsUrl) {
    try {
      const parsed = new URL(origin.mapsUrl);
      if (parsed.pathname.includes("/maps/dir") && parsed.searchParams.get("destination")) {
        return origin.mapsUrl;
      }
    } catch {
      // Fall through to build a fresh directions URL.
    }
  }
  const params = new URLSearchParams({
    api: "1",
    origin: toMapsPlaceQuery(origin),
    destination: toMapsPlaceQuery(destination),
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
