"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { NestlySidebar } from "./NestlySidebar";
import { TopBar } from "./TopBar";
import { MobileTopHeader, MobileBottomNav } from "./MobileNav";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/hooks/use-auth";
import { stopImpersonationAndLeave } from "@/lib/auth/switch-account";
import { ImpersonationBar } from "./ImpersonationBar";

export interface AppShellProps {
  children: React.ReactNode;
  className?: string;
}

export function AppShell({ children, className }: AppShellProps) {
  const router = useRouter();
  const { user } = useAuth();
  const [isExiting, setIsExiting] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const isImpersonating = mounted && (
    Boolean(user?.is_impersonated) ||
    (typeof window !== "undefined" && localStorage.getItem("digicardo_impersonating") === "true") ||
    (typeof document !== "undefined" && document.cookie.includes("digicardo_impersonating=true"))
  );

  // Agents and admins don't have a card editor of their own: visiting it directly (not while
  // viewing a customer's card) sends them to their panel.
  React.useEffect(() => {
    if (!mounted || isImpersonating) return;
    if (user?.role === "agent") router.replace("/agent/dashboard");
    else if (user?.role === "franchise" || user?.role === "franchise_staff") router.replace("/franchise/dashboard");
    else if (user?.role === "admin") router.replace("/admin/dashboard");
  }, [mounted, user, isImpersonating, router]);

  const impersonatorRole =
    user?.impersonator_role ||
    (typeof window !== "undefined" ? localStorage.getItem("digicardo_impersonator_role") : null);
  const isFranchiseMode = impersonatorRole === "franchise";
  const isAgentMode = impersonatorRole === "agent" || isFranchiseMode;

  // Full-page navigation (see lib/auth/switch-account): the button stays in its "Returning…" state.
  const handleStopImpersonation = () => {
    setIsExiting(true);
    void stopImpersonationAndLeave();
  };

  return (
    // Nestly look: warm off-white canvas with a soft sage glow along the top.
    <div
      className="flex min-h-screen flex-col bg-[#F3F2EE] bg-[linear-gradient(180deg,#CBD5B1_0px,#D9E0C6_140px,#EAEBE0_300px,#F3F2EE_460px)] bg-no-repeat text-foreground antialiased md:flex-row"
      suppressHydrationWarning
    >
      <NestlySidebar />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col" suppressHydrationWarning>
        <div className="sticky top-0 z-30 flex w-full flex-col md:static">
          {/* Shown while an admin or agent is editing a customer's card */}
          {isImpersonating && (
            <ImpersonationBar
              mode={isFranchiseMode ? "Franchise mode" : isAgentMode ? "Agent mode" : "Admin mode"}
              name={user?.name || "this customer"}
              prefix={isAgentMode ? "Editing the card for " : "Managing "}
              exitLabel={isFranchiseMode ? "Back to franchise panel" : isAgentMode ? "Back to agent panel" : "Back to admin"}
              exiting={isExiting}
              onExit={handleStopImpersonation}
            />
          )}

          <TopBar className="hidden md:flex" />
          <MobileTopHeader />
        </div>

        <main
          className={cn(
            "mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-12 md:pt-6 lg:px-8 lg:pt-8",
            className
          )}
        >
          {children}
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
