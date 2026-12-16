"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Counts the times the user tried to leave a section that still has a problem (Done, Back,
 * Next, close). Forms read it to show every error and move the cursor to the first one.
 */
export const LeaveAttemptContext = React.createContext(0);

const footerButton =
  "inline-flex h-10 min-w-[96px] items-center justify-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#27272A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3FE4] disabled:pointer-events-none disabled:bg-[#E4E4E7] disabled:text-[#A1A1AA]";

/**
 * Edits one card section in a pop-up instead of expanding it in the list.
 * Phones: a sheet that slides up from the bottom. Larger screens: a dialog centred over
 * a dimmed page.
 */
export function SectionDialog({
  title,
  description,
  icon: Icon,
  headerAction,
  onClose,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  headerAction?: React.ReactNode;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  prevLabel?: string;
  nextLabel?: string;
  children: React.ReactNode;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  // Lock page scroll and return focus to whatever opened the dialog.
  React.useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  // New section: scroll to the top and focus the first field (not on phones, where that
  // would pop the keyboard over the form).
  React.useEffect(() => {
    if (!mounted) return;
    bodyRef.current?.scrollTo({ top: 0 });
    const wide = window.matchMedia("(min-width: 640px)").matches;
    const first = wide ? bodyRef.current?.querySelector<HTMLElement>("input:not([type=file]):not(.sr-only), textarea, select") : null;
    (first ?? panelRef.current)?.focus({ preventScroll: true });
  }, [mounted, title]);

  // Escape closes; Tab stays inside. Ignored while a dialog on top (e.g. the image cropper) is open.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelectorAll('[aria-modal="true"]').length > 1) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]):not([type=file]), textarea, select, [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#18181B]/40 animate-in fade-in duration-200 sm:items-center sm:p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[20px] bg-card shadow-[0_24px_60px_rgba(16,24,40,0.25)] outline-none animate-in fade-in slide-in-from-bottom-6 duration-300 ease-out sm:max-h-[85vh] sm:max-w-[600px] sm:rounded-[20px] sm:zoom-in-95 sm:slide-in-from-bottom-3 lg:max-h-[min(760px,calc(100vh-120px))]"
      >
        {/* Header */}
        <div className="flex items-start gap-3 border-b border-border px-5 py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EFECFD] text-[#3D2AAD]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-semibold text-foreground">{title}</h2>
            <p className="text-[13px] text-muted-foreground">{description}</p>
          </div>
          {headerAction}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-[#52525B] hover:bg-muted"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form */}
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {children}
        </div>

        {/* Footer: Back · Next · Done, centred */}
        <div className="flex items-center justify-center gap-2 border-t border-border bg-card px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:gap-3">
          <button
            type="button"
            onClick={onPrev}
            disabled={!onPrev}
            aria-label={prevLabel ? `Back: ${prevLabel}` : "Previous section"}
            title={prevLabel}
            className={footerButton}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!onNext}
            aria-label={nextLabel ? `Next: ${nextLabel}` : "Next section"}
            title={nextLabel}
            className={footerButton}
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={onClose} className={cn(footerButton, "px-6")}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
