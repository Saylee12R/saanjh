import React from "react";

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => (
  <div
    className={`rounded-3xl border border-brand-border/70 bg-white shadow-[0_12px_40px_rgba(31,31,31,0.04)] ${className}`}
  >
    {children}
  </div>
);

type BadgeTone = "neutral" | "primary" | "accent" | "success" | "warning";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-[#F4EFE8] text-brand-text border-brand-border/60",
  primary: "bg-brand-primary/10 text-brand-primary border-brand-primary/20",
  accent: "bg-brand-accent/15 text-[#8A5A44] border-brand-accent/30",
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}> = ({ children, tone = "neutral", className = "" }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${badgeTones[tone]} ${className}`}
  >
    {children}
  </span>
);
