"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Panel } from "@/components/console/ui";
import { franchiseApi, rupees } from "@/lib/franchise/api";

export interface PackageSummary {
  received: number;
  package_sales: number;
  packages_sold: number;
  franchises_purchased: number;
  credits_allocated: number;
  cards_used: number;
  credits_remaining: number;
  pending: number;
}

/**
 * Admin: franchise package figures. "Received" is admin revenue (money paid by franchises);
 * "Package sales" is what was billed. Franchise customer card sales are never included.
 */
export function FranchisePackageSummary({ refreshKey = 0, showLink = false }: { refreshKey?: number; showLink?: boolean }) {
  const [s, setS] = useState<PackageSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    franchiseApi<PackageSummary>("admin/franchise-packages/summary")
      .then((r) => setS(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : "Couldn't load package figures."));
  }, [refreshKey]);

  const n = (v?: number) => (v ?? 0).toLocaleString("en-IN");
  const tiles: { label: string; value: string; hint?: string; warn?: boolean }[] = [
    { label: "Package revenue received", value: rupees(s?.received), hint: "Paid by franchises" },
    { label: "Package sales (billed)", value: rupees(s?.package_sales), hint: `${n(s?.packages_sold)} packages sold` },
    { label: "Pending package payments", value: rupees(s?.pending), hint: "Billed, not yet paid", warn: (s?.pending ?? 0) > 0.009 },
    { label: "Franchises purchased", value: n(s?.franchises_purchased) },
    { label: "Card credits allocated", value: n(s?.credits_allocated) },
    { label: "Cards used", value: n(s?.cards_used) },
    { label: "Credits remaining", value: n(s?.credits_remaining) },
  ];

  return (
    <Panel
      title="Franchise packages"
      description="Your revenue from franchises is the money they pay for packages. Cards franchises sell to their own customers are their revenue, not yours, and are not counted here."
      action={
        showLink ? (
          <Link href="/admin/franchise-packages" className="text-sm font-medium text-[#343C22] hover:underline">
            Manage packages
          </Link>
        ) : undefined
      }
    >
      {error ? (
        <p className="px-5 py-4 text-sm text-destructive">{error}</p>
      ) : (
        <div className="grid grid-cols-2 gap-px bg-[#E9E9E2] sm:grid-cols-3 lg:grid-cols-4">
          {tiles.map((t) => (
            <div key={t.label} className={`px-5 py-4 ${t.warn ? "bg-[#FEF6E7]" : "bg-[#FBFBF8]"}`}>
              <p className="text-sm text-muted-foreground">{t.label}</p>
              <p className={`mt-1 text-[24px] font-light tracking-tight ${t.warn ? "text-[#92400E]" : "text-[#121212]"}`}>
                {s ? t.value : <span className="skeleton inline-block h-6 w-20 rounded-md align-middle" />}
              </p>
              {t.hint && <p className="text-xs text-muted-foreground">{t.hint}</p>}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
