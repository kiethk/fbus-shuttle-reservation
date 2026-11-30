"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, AuthUser, logoutAndRedirect } from "@/lib/api";

export default function CoordinatorPlaceholderPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "COORDINATOR") {
          router.replace(u.role === "ADMIN" ? "/admin" : "/trips");
          return;
        }
        setUser(u);
      })
      .catch(() => router.replace("/login"));
  }, [router]);

  if (!user) return <main className="p-6 text-sm text-slate-500">Đang tải...</main>;

  return (
    <main className="mx-auto max-w-4xl p-6">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-lg font-bold">Trang Điều Phối Viên F-BUS</h1>
          <p className="text-sm text-slate-600">
            {user.fullName} — {user.email}
          </p>
        </div>
        <button
          onClick={() => logoutAndRedirect(router.replace)}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
        >
          Đăng xuất
        </button>
      </header>
      <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600">
        Base Auth đã sẵn sàng. Kỳ sẽ triển khai UI Quản lý chuyến & Điểm danh QR tại đây.
      </div>
    </main>
  );
}
