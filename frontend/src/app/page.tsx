"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getStoredUser, getToken } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = getToken();
    const user = getStoredUser();
    if (!token || !user) {
      router.replace("/login");
      return;
    }
    if (user.role === "ADMIN") router.replace("/admin");
    else if (user.role === "COORDINATOR") router.replace("/coordinator");
    else router.replace("/trips");
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <p className="text-sm text-slate-500">Đang điều hướng...</p>
    </main>
  );
}
