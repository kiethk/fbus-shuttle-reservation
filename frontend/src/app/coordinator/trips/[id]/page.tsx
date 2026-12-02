"use client";

import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function CoordinatorTripDetailRedirectPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  useEffect(() => {
    const id = typeof params?.id === "string" ? params.id : "";
    if (id) {
      router.replace(`/coordinator/trips/${id}/boarding`);
    } else {
      router.replace("/coordinator");
    }
  }, [params, router]);

  return (
    <main className="fbus-ambient-bg flex min-h-screen items-center justify-center p-6 text-sm text-[#565E74]">
      Đang chuyển sang màn hình Điểm danh Boarding...
    </main>
  );
}
