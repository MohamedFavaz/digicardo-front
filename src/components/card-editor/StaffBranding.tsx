"use client";

import * as React from "react";
import { useCardEditor } from "@/lib/editor/store";
import { cn } from "@/lib/utils";
import { profileApi } from "@/lib/api/profile";
import { BrandingToggle } from "@/components/partner/BrandingToggle";

/**
 * Admin / franchise owner, signed in to a customer's card: "Made with Tapwo" switch that works
 * on any plan and is saved straight away (not part of the theme autosave or undo).
 */
export function StaffBranding({ className }: { className?: string }) {
  const { hide, canManage } = useCardEditor((s) => s.branding);
  const setBrandingHidden = useCardEditor((s) => s.setBrandingHidden);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  if (!canManage) return null;

  const change = async (show: boolean) => {
    const previous = hide;
    setBrandingHidden(!show);
    setSaving(true);
    setError(null);
    try {
      const r = await profileApi.setBranding(!show);
      setBrandingHidden(r.hide);
    } catch (e) {
      setBrandingHidden(previous);
      setError(e instanceof Error ? e.message : "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={cn("space-y-1.5", className)}>
      <BrandingToggle
        checked={!hide}
        onChange={(v) => void change(v)}
        disabled={saving}
        description="Staff setting: applies to this card on any plan. Saved straight away."
      />
      {error && <p role="alert" className="text-[13px] font-medium text-destructive">{error}</p>}
    </div>
  );
}
