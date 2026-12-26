import * as React from "react";
import { cn } from "@/lib/utils";

const TONES = {
  Critical: "bg-red-500/15 text-red-300 ring-red-500/40",
  High: "bg-orange-500/15 text-orange-300 ring-orange-500/40",
  Medium: "bg-yellow-500/15 text-yellow-200 ring-yellow-500/40",
  neutral: "bg-slate-700/40 text-slate-300 ring-slate-600",
} as const;

export function Badge({
  tone = "neutral",
  className,
  ...p
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof TONES }) {
  return (
    <span
      className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset", TONES[tone], className)}
      {...p}
    />
  );
}
