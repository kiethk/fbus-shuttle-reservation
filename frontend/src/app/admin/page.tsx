"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, AuthUser, logoutAndRedirect } from "@/lib/api";

export default function AdminPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [coordinators, setCoordinators] = useState<AuthUser[]>([]);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadCoordinators = useCallback(async () => {
    const list = await apiFetch<AuthUser[]>("/api/admin/coordinators");
    setCoordinators(list);
  }, []);

  useEffect(() => {
    apiFetch<AuthUser>("/api/auth/me")
      .then((u) => {
        if (u.role !== "ADMIN") {
          router.replace(u.role === "COORDINATOR" ? "/coordinator" : "/trips");
          return;
        }
        setUser(u);
        return loadCoordinators();
      })
      .catch(() => router.replace("/login"));
  }, [router, loadCoordinators]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiFetch<AuthUser>("/api/admin/coordinators", {
        method: "POST",
        body: JSON.stringify({ email, fullName, password }),
      });
      setEmail("");
      setFullName("");
      setPassword("");
      await loadCoordinators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo tài khoản thất bại");
    } finally {
      setLoading(false);
    }
  }

  async function toggleStatus(coord: AuthUser) {
    setError("");
    try {
      await apiFetch<AuthUser>(`/api/admin/coordinators/${coord.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ active: !coord.active }),
      });
      await loadCoordinators();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật trạng thái thất bại");
    }
  }

  if (!user) return <main className="p-6 text-sm text-slate-500">Đang tải...</main>;

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <header className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-bold">Quản trị Hệ thống (/admin)</h1>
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

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold">Tạo tài khoản Điều phối viên (ĐPV)</h2>
        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
        <form onSubmit={handleCreate} className="mt-4 grid gap-3 sm:grid-cols-4">
          <input
            type="email"
            required
            placeholder="Email ĐPV (vd: dpv1@fpt.edu.vn)"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Họ tên ĐPV"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Mật khẩu (>= 6 ký tự)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {loading ? "Đang tạo..." : "Tạo ĐPV"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-semibold">Danh sách Điều phối viên ({coordinators.length})</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <tr>
                <th className="py-2 pr-4">Họ tên</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Trạng thái</th>
                <th className="py-2">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coordinators.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-4 font-medium">{c.fullName}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{c.email}</td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        c.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {c.active ? "Đang hoạt động" : "Đã khóa"}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <button
                      onClick={() => toggleStatus(c)}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-100"
                    >
                      {c.active ? "Khóa" : "Mở khóa"}
                    </button>
                  </td>
                </tr>
              ))}
              {coordinators.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-400">
                    Chưa có điều phối viên nào
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
