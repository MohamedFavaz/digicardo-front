"use client";

import { LogoMark } from "@/components/ui/TapwoLogo";
import { Switch } from "@/components/card-editor/fields";

/**
 * "Made with Tapwo" switch for admins and franchise owners (create-card forms and the card
 * editor while signed in to a customer's card). Applies whatever the card's plan is.
 */
export function BrandingToggle({
  checked,
  onChange,
  disabled,
  description = "The small “Made with Tapwo” link at the bottom of the card.",
}: {
  checked: boolean;
  onChange: (show: boolean) => void;
  disabled?: boolean;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
          <LogoMark size={18} />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground">Show “Made with Tapwo”</div>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
      </div>
      <span className={disabled ? "pointer-events-none opacity-50" : undefined}>
        <Switch checked={checked} onChange={onChange} label="Show Made with Tapwo" />
      </span>
    </div>
  );
}
