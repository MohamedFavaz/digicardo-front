"use client";
import { useEffect, useState } from "react";
import { ImpersonationBar } from "@/components/dashboard/ImpersonationBar";
import { stopImpersonationAndLeave } from "@/lib/auth/switch-account";

/**
 * Shown at the top of the agent and franchise panels while an admin has opened that account
 * ("Open panel" in the admin console). "Back to admin" restores the admin session.
 */
export function AdminViewingBanner() {
  const [name, setName] = useState<string | null>(null);
  // "admin" (admin viewing an agent / franchise / staff panel) or "franchise_owner" (owner viewing a staff panel).
  const [mode, setMode] = useState<"admin" | "franchise_owner">("admin");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/bff/v1/auth/me", { credentials: "include", headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const u = json?.data;
        if (alive && u?.is_impersonated && (u?.impersonator_role === "admin" || u?.impersonator_role === "franchise_owner")) {
          setMode(u.impersonator_role);
          setName(u.name || "this account");
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!name) return null;

  return (
    <ImpersonationBar
      className="pb-1"
      mode={mode === "franchise_owner" ? "Owner mode" : "Admin mode"}
      name={name}
      prefix="Viewing "
      suffix="'s panel"
      exitLabel={mode === "franchise_owner" ? "Back to owner" : "Back to admin"}
      exiting={leaving}
      onExit={() => {
        setLeaving(true);
        void stopImpersonationAndLeave();
      }}
    />
  );
}
