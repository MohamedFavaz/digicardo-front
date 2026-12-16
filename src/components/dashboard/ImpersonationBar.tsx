"use client";

import * as React from "react";
import { ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Floating notice shown while someone (admin, agent, franchise owner) is acting inside
 * another person's account. Frosted violet glass so it stands out without a heavy black bar.
 */
export function ImpersonationBar({
  mode,
  name,
  prefix,
  suffix,
  exitLabel,
  exiting,
  onExit,
  className,
}: {
  /** e.g. "Admin mode" */
  mode: string;
  /** Whose account is open. */
  name: string;
  /** Text before the name, e.g. "Managing ". */
  prefix?: string;
  /** Text after the name, e.g. "'s panel". */
  suffix?: string;
  exitLabel: string;
  exiting: boolean;
  onExit: () => void;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div className={cn("px-3 pt-3 sm:px-5 lg:px-8", className)}>
      <div
        role="status"
        className="relative flex items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#DDD6FE]/80 bg-gradient-to-r from-[#F5F3FF]/90 via-white/75 to-[#EEF2FF]/85 py-2 pl-2 pr-2 shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-14px_rgba(91,63,228,0.35)] backdrop-blur-xl sm:pl-3"
      >
        {/* Soft violet glow on the left edge. */}
        <span aria-hidden="true" className="pointer-events-none absolute -left-10 top-1/2 h-24 w-40 -translate-y-1/2 rounded-full bg-[#8B5CF6]/20 blur-2xl" />

        <div className="relative flex min-w-0 items-center gap-2.5 sm:gap-3">
          <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C5CFA] to-[#4F35D2] text-white shadow-[0_4px_12px_-2px_rgba(91,63,228,0.55)]">
            <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22C55E] opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-white bg-[#22C55E]" />
            </span>
          </span>

          <span className="hidden shrink-0 rounded-lg border border-[#C4B5FD]/70 bg-white/70 px-2 py-0.5 text-xs font-semibold text-[#4C1D95] sm:inline-block">
            {mode}
          </span>

          <span className="flex min-w-0 items-center gap-2 text-sm text-[#52525B]">
            <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#18181B] text-[10px] font-bold text-white md:flex" aria-hidden="true">
              {initials || "?"}
            </span>
            <span className="truncate">
              <span className="font-semibold text-[#4C1D95] sm:hidden">{mode} · </span>
              {prefix}
              <span className="font-semibold text-foreground">{name}</span>
              {suffix}
            </span>
          </span>
        </div>

        <button
          type="button"
          onClick={onExit}
          disabled={exiting}
          className="relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#18181B] px-3.5 text-sm font-semibold text-white shadow-[0_4px_12px_-4px_rgba(24,24,27,0.5)] transition-all hover:-translate-y-px hover:bg-[#27272A] active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
        >
          {exiting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <ArrowLeft className="h-4 w-4" aria-hidden="true" />}
          <span className="hidden sm:inline">{exiting ? "Returning…" : exitLabel}</span>
          <span className="sm:hidden">{exiting ? "…" : "Exit"}</span>
        </button>
      </div>
    </div>
  );
}
