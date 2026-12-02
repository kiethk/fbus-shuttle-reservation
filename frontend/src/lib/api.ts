export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

const TOKEN_KEY = "fbus_token";
const USER_KEY = "fbus_user";

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export interface AuthUser {
  id: string;
  studentId: string | null;
  email: string;
  fullName: string;
  role: "STUDENT" | "COORDINATOR" | "ADMIN";
  strikeCount: number;
  lockedUntil: string | null;
  active: boolean;
}

export interface CachedPassInfo {
  hasPass: boolean;
  validFrom: string | null;
  validUntil: string | null;
  daysLeft: number;
  pendingOrder: number | null;
}

export const sessionCache: {
  user: AuthUser | null;
  pass: CachedPassInfo | null;
  walletBalance: number | null;
  sidebarCollapsed: boolean;
  notifications: unknown[] | null;
  trips: { key: string; items: unknown[]; demoMode: boolean } | null;
  locations: unknown[] | null;
  tickets: Record<string, { items: unknown[]; demoMode: boolean }>;
} = {
  user: null,
  pass: null,
  walletBalance: null,
  sidebarCollapsed: false,
  notifications: null,
  trips: null,
  locations: null,
  tickets: {},
};

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: AuthUser) {
  sessionCache.user = user;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  sessionCache.user = null;
  sessionCache.pass = null;
  sessionCache.walletBalance = null;
  sessionCache.notifications = null;
  sessionCache.trips = null;
  sessionCache.locations = null;
  sessionCache.tickets = {};
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: string; message?: string }).error ||
      (data as { message?: string }).message ||
      `Lỗi ${res.status}`;
    throw new ApiError(res.status, message);
  }
  return data as T;
}

export async function logoutAndRedirect(push: (url: string) => void) {
  try {
    await apiFetch("/api/auth/logout", { method: "POST" });
  } catch {
    // ignore network error on logout
  } finally {
    clearSession();
    push("/login");
  }
}
