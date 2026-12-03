import { NextResponse } from "next/server";

const DEFAULT_GPS_BUS_URL = "https://gps-bus-xi.vercel.app";
const NO_STORE_HEADERS = { "Cache-Control": "no-store" } as const;

export const dynamic = "force-dynamic";

function resolveGpsBusBaseUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_GPS_BUS_URL ?? DEFAULT_GPS_BUS_URL).trim();
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Fallback to default hosted GPS-Bus URL
  }
  return DEFAULT_GPS_BUS_URL;
}

export async function GET() {
  const baseUrl = resolveGpsBusBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/api/fleet/state`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return NextResponse.json(
        { ok: false, vehicles: [], status: res.status },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const body = (await res.json()) as {
      snapshot?: {
        simulatedTimeIso?: string;
        isRushHour?: boolean;
        updatedAtIso?: string;
        vehicles?: unknown[];
      } | null;
      storage?: string;
    };

    const snapshot = body?.snapshot;
    return NextResponse.json(
      {
        ok: true,
        storage: body?.storage ?? "unknown",
        simulatedTimeIso: snapshot?.simulatedTimeIso ?? null,
        isRushHour: Boolean(snapshot?.isRushHour),
        updatedAtIso: snapshot?.updatedAtIso ?? null,
        vehicles: Array.isArray(snapshot?.vehicles) ? snapshot.vehicles : [],
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { ok: false, vehicles: [] },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  }
}
