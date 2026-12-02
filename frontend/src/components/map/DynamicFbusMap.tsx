"use client";

import dynamic from "next/dynamic";
import type { FbusLeafletMapProps } from "./FbusLeafletMap";

const LazyMap = dynamic(
  () => import("./FbusLeafletMap").then((mod) => mod.FbusLeafletMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[480px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-sm font-semibold text-slate-500">
        Đang tải bản đồ tuyến F-BUS TP.HCM...
      </div>
    ),
  },
);

export function DynamicFbusMap(props: FbusLeafletMapProps) {
  return <LazyMap {...props} />;
}
