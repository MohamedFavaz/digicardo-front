import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Tapwo logo.
 * - Wordmark: "Tap" in black + "wo" in purple (public/tapwo-logo.png). On dark backgrounds
 *   (wordmarkClassName contains "text-white") it switches to white "Tap" + light purple "wo"
 *   (public/tapwo-logo-white.png).
 * - LogoMark: white "T" on a purple tile, for square spots (favicon, collapsed sidebar, QR badge,
 *   "Made with" footers). Static files: public/logo.png, apple-touch-icon.png, app/favicon.ico.
 * - TapGlyph: a generic contactless "tap" symbol (dot + waves) used as decoration, not the brand.
 */

export const BRAND_PURPLE = "#55029C";
const WORDMARK_RATIO = 1200 / 325;

/** The tap symbol on its own (24×24 box). */
export function TapGlyph({ className, color = BRAND_PURPLE, style }: { className?: string; color?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden="true" fill="none">
      <circle cx="5" cy="12" r="3.2" fill={color} />
      <path d="M11.5 5.5a9.2 9.2 0 0 1 0 13M17 1.8a14.5 14.5 0 0 1 0 20.4" stroke={color} strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

/** Square app icon: white "T" on a purple tile (same as public/logo.png and the favicon). */
export function LogoMark({ size = 28, className, title }: { size?: number; className?: string; title?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static brand icon
    <img
      src="/logo.png"
      width={size}
      height={size}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      className={cn("shrink-0 rounded-[22%]", className)}
      draggable={false}
    />
  );
}

/** Wordmark heights (px) per size. */
const SIZES = {
  xs: { h: 18, mark: 20 },
  sm: { h: 22, mark: 24 },
  md: { h: 26, mark: 28 },
  lg: { h: 30, mark: 32 },
  xl: { h: 40, mark: 44 },
} as const;

export type LogoSize = keyof typeof SIZES;

interface TapwoLogoProps {
  className?: string;
  /** Applied to the wordmark image (or the tile when icon only). */
  iconClassName?: string;
  size?: LogoSize;
  /** false = the square icon only. */
  showWordmark?: boolean;
  /** "text-white" here switches to the version for dark backgrounds. */
  wordmarkClassName?: string;
  subtitle?: string;
  proBadge?: boolean;
  /** Kept for older call sites. */
  variant?: "default" | "inverted" | "mono" | "badge";
}

export const TapwoLogo: React.FC<TapwoLogoProps> = ({
  className,
  iconClassName,
  size = "md",
  showWordmark = true,
  wordmarkClassName,
  subtitle,
  proBadge = false,
  variant,
}) => {
  const s = SIZES[size];
  if (!showWordmark) return <LogoMark size={s.mark} className={cn(iconClassName, className)} title="Tapwo" />;

  const onDark = /text-white/.test(wordmarkClassName ?? "") || variant === "inverted";
  return (
    <span className={cn("inline-flex select-none flex-col", className)}>
      <span className="inline-flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand wordmark */}
        <img
          src={onDark ? "/tapwo-logo-white.png" : "/tapwo-logo.png"}
          alt="Tapwo"
          height={s.h}
          width={Math.round(s.h * WORDMARK_RATIO)}
          style={{ height: s.h, width: "auto" }}
          className={cn("block shrink-0", iconClassName)}
          draggable={false}
        />
        {proBadge && <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-xs font-medium leading-none text-primary">Pro</span>}
      </span>
      {subtitle && <span className="mt-1 text-xs leading-tight text-muted-foreground">{subtitle}</span>}
    </span>
  );
};

export default TapwoLogo;
