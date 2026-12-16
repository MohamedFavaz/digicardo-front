"use client";
import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles, TrendingUp } from "lucide-react";
import { Panel } from "@/components/console/ui";
import { rupees } from "@/lib/franchise/api";

export interface FranchiseEarnings {
  collected: number;
  renewals?: number;
  card_sales?: number;
  cards_sold?: number;
  cards_without_amount?: number;
  package_expense?: number;
  paid_to_admin?: number;
  due_to_admin?: number;
  gross_profit?: number;
  staff_commission: number;
  digicardo_cost: number;
  net: number;
  this_month_collected: number;
  typical_card_price?: number;
  credits_potential?: number;
}

interface Props {
  earnings?: FranchiseEarnings;
  cardLimit: number;
  cardsUsed: number;
  remainingCredits: number;
  loading?: boolean;
}

const n = (v: number) => v.toLocaleString("en-IN");

/**
 * The owner's money, framed as progress: how much of the package investment sales have earned back,
 * what the remaining credits can still bring in, and the profit once the investment is covered.
 * Never shows a negative "loss" figure: before break-even it shows what is left to earn back.
 */
export function FranchiseAccountsPanel({ earnings: e, cardLimit, cardsUsed, remainingCredits, loading }: Props) {
  const sales = e?.card_sales ?? (e?.collected ?? 0) + (e?.renewals ?? 0);
  const investment = (e?.package_expense ?? 0) + (e?.digicardo_cost ?? 0);
  const covered = investment <= 0 || sales >= investment;
  const toGo = Math.max(0, investment - sales);
  const pct = investment > 0 ? Math.min(100, Math.round((sales / investment) * 100)) : 100;
  const price = e?.typical_card_price ?? 0;
  const cardsToGo = price > 0 ? Math.ceil(toGo / price) : null;
  const potential = e?.credits_potential ?? 0;
  const profitAfterCredits = sales + potential - investment;
  const commission = e?.staff_commission ?? 0;
  const profit = (e?.net ?? 0) >= 0 ? e?.net ?? 0 : Math.max(0, e?.gross_profit ?? 0);

  const tiles: { label: string; value: string; hint: string; highlight?: boolean }[] = [
    {
      label: "Card sales",
      value: rupees(sales),
      hint: `${n(e?.cards_sold ?? 0)} cards${(e?.renewals ?? 0) > 0 ? ` + ${rupees(e?.renewals)} renewals` : ""} · ${rupees(e?.this_month_collected ?? 0)} this month`,
    },
    {
      label: "Your investment",
      value: rupees(investment),
      hint: covered && investment > 0 ? "Fully earned back" : `Card credits for ${n(cardLimit)} cards`,
    },
    covered
      ? {
          label: "Your profit",
          value: rupees(profit),
          hint: commission > 0 ? `After ${rupees(commission)} staff commission` : "Everything you sell now is profit",
          highlight: true,
        }
      : {
          label: "Left to earn back",
          value: rupees(toGo),
          hint: cardsToGo !== null ? `About ${n(cardsToGo)} more card${cardsToGo === 1 ? "" : "s"} at ${rupees(price)}` : "Set your prices to see how many cards",
          highlight: true,
        },
  ];

  return (
    <Panel title="Your accounts" icon={TrendingUp} description="What your customers pay you, and how your card credits are paying off. All time.">
      <div className="grid grid-cols-1 gap-px bg-[#E9E9E2] sm:grid-cols-3">
        {tiles.map((t) => (
          <div key={t.label} className={`px-5 py-4 ${t.highlight ? "bg-[#F1F5E8]" : "bg-[#FBFBF8]"}`}>
            <p className="text-sm text-muted-foreground">{t.label}</p>
            <p className={`mt-1 text-[26px] font-light tracking-tight ${t.highlight ? "text-[#3F5520]" : "text-[#121212]"}`}>
              {loading ? <span className="skeleton inline-block h-6 w-20 rounded-md align-middle" /> : t.value}
            </p>
            <p className="text-xs text-muted-foreground">{t.hint}</p>
          </div>
        ))}
      </div>

      {!loading && e && (
        <div className="space-y-3 border-t border-border px-5 py-4">
          {investment > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  {covered ? <CheckCircle2 className="h-4 w-4 text-[#3F5520]" /> : null}
                  {covered ? "Investment earned back" : `${pct}% of your investment earned back`}
                </span>
                <span className="text-muted-foreground">
                  {rupees(Math.min(sales, investment))} of {rupees(investment)}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#E9E9E2]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Investment earned back">
                <div className="h-full rounded-full bg-[#5C7A2E] transition-all" style={{ width: `${Math.max(pct, sales > 0 ? 3 : 0)}%` }} />
              </div>
            </div>
          )}

          {remainingCredits > 0 && (
            <p className="flex items-start gap-2 rounded-xl bg-[#F1F5E8] px-3.5 py-2.5 text-sm text-[#3F5520]">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
              {potential > 0 ? (
                <span>
                  Your <strong>{n(remainingCredits)} card credits</strong> left can bring in about <strong>{rupees(potential)}</strong>
                  {profitAfterCredits > 0 ? (
                    <>
                      {" "}
                      — that&apos;s about <strong>{rupees(profitAfterCredits)}</strong> profit once they&apos;re sold.
                    </>
                  ) : (
                    "."
                  )}
                </span>
              ) : (
                <span>
                  You have <strong>{n(remainingCredits)} card credits</strong> ready to sell.{" "}
                  <Link href="/franchise/plans" className="font-medium underline">
                    Set your prices
                  </Link>{" "}
                  to see what they can earn.
                </span>
              )}
            </p>
          )}

          <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-muted-foreground">
            <span>
              Card credits: <span className="font-medium text-foreground">{n(cardsUsed)} used of {n(cardLimit)}</span> ({n(remainingCredits)} left)
            </span>
            {commission > 0 && (
              <span>
                Staff commission: <span className="font-medium text-foreground">{rupees(commission)}</span>
              </span>
            )}
            <span>
              Paid to Tapwo: <span className="font-medium text-foreground">{rupees(e.paid_to_admin ?? 0)}</span>
              {(e.due_to_admin ?? 0) > 0 && <> · {rupees(e.due_to_admin)} still to pay</>}
            </span>
            {(e.cards_without_amount ?? 0) > 0 && (
              <span className="font-medium text-amber-700">
                {e.cards_without_amount} card{e.cards_without_amount === 1 ? "" : "s"} still need the customer payment entered
              </span>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
