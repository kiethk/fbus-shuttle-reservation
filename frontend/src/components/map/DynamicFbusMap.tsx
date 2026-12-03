"use client";

import dynamic from "next/dynamic";
import type { FbusMapProps } from "./FbusMapLibreMap";

const LazyMap = dynamic(
  () => import("./FbusMapLibreMap").then((mod) => mod.FbusMapLibreMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-500">
        Đang tải bản đồ tuyến F-BUS TP. Thủ Đức...
      </div>
    ),
  },
);

export function DynamicFbusMap(props: FbusMapProps) {
  return <LazyMap {...props} />;
}
