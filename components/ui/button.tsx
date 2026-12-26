import * as React from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  default: "bg-emerald-500 text-slate-950 hover:bg-emerald-400",
  outline: "border border-slate-700 bg-transparent text-slate-200 hover:bg-slate-800",
  ghost: "text-slate-300 hover:bg-slate-800",
  toggle: "border border-slate-700 text-slate-300 hover:bg-slate-800 aria-pressed:border-emerald-500 aria-pressed:bg-emerald-500/15 aria-pressed:text-emerald-200",
} as const;

export const Button = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; size?: "sm" | "md" }
>(function Button({ variant = "default", size = "md", className, ...p }, ref) {
  return (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-xs" : "h-9 px-4 text-sm",
        VARIANTS[variant],
        className
      )}
      {...p}
    />
  );
});
