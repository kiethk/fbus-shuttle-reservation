"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function BoardingIndexRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/coordinator");
  }, [router]);

  return (
    <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6 text-sm text-[#565E74]">
      Đang chuyển hướng tới danh sách chuyến Điều phối viên...
    </main>
  );
}
