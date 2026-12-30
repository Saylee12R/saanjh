"use client";

import dynamic from "next/dynamic";
import type { HeritageMapProps } from "./HeritageMap";

export const DynamicHeritageMap = dynamic<HeritageMapProps>(
  () => import("./HeritageMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[460px] w-full rounded-3xl border border-brand-border/70 bg-[#F4EFE8] flex items-center justify-center text-sm text-brand-secondary">
        Loading interactive India heritage map...
      </div>
    ),
  }
);
