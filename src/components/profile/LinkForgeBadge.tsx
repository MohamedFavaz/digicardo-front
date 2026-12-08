import React from "react";
import { LogoMark } from "@/components/ui/TapwoLogo";
import Link from "next/link";

interface TapwoBadgeProps {
  className?: string;
}

export const TapwoBadge: React.FC<TapwoBadgeProps> = ({ className = "" }) => {
  return (
    <div className={`py-6 flex items-center justify-center ${className}`} data-testid="tapwo-branding-badge">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-black/10 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white backdrop-blur-md border border-black/5 dark:border-white/10 transition-all hover:scale-105 group"
      >
        <LogoMark size={14} />
        <span>Powered by <strong>Tapwo</strong></span>
      </Link>
    </div>
  );
};

export const LinkForgeBadge = TapwoBadge;
export default TapwoBadge;
