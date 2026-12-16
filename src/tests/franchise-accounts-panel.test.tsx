import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FranchiseAccountsPanel, type FranchiseEarnings } from "@/components/franchise/FranchiseAccountsPanel";

const base: FranchiseEarnings = {
  collected: 0, renewals: 0, card_sales: 0, cards_sold: 0, cards_without_amount: 0,
  package_expense: 25000, paid_to_admin: 0, due_to_admin: 25000, gross_profit: -25000,
  staff_commission: 0, digicardo_cost: 0, net: -25000, this_month_collected: 0,
  typical_card_price: 0, credits_potential: 0,
};

const text = (html: string) => html.replace(/<[^>]+>/g, " ");

describe("FranchiseAccountsPanel", () => {
  it("never shows a loss: a new franchise sees what is left to earn back", () => {
    const html = text(renderToStaticMarkup(<FranchiseAccountsPanel earnings={base} cardLimit={50} cardsUsed={0} remainingCredits={50} />));
    expect(html).not.toMatch(/₹\s*-|-\s*₹|−/);
    expect(html).toContain("Left to earn back");
    expect(html).toContain("₹25,000");
    expect(html).toContain("0% of your investment earned back");
    expect(html).toContain("Set your prices");
  });

  it("shows cards to go and what the remaining credits can bring in", () => {
    const e = { ...base, collected: 5000, card_sales: 5000, cards_sold: 10, gross_profit: -20000, net: -20000, typical_card_price: 500, credits_potential: 20000 };
    const html = text(renderToStaticMarkup(<FranchiseAccountsPanel earnings={e} cardLimit={50} cardsUsed={10} remainingCredits={40} />));
    expect(html).toContain("About 40 more cards at ₹500");
    expect(html).toContain("20% of your investment earned back");
    expect(html).toContain("₹20,000");
    expect(html).not.toMatch(/₹\s*-|-\s*₹/);
  });

  it("shows profit once the investment is earned back", () => {
    const e = { ...base, collected: 30000, card_sales: 30000, cards_sold: 60, gross_profit: 5000, staff_commission: 1000, net: 4000, typical_card_price: 500 };
    const html = text(renderToStaticMarkup(<FranchiseAccountsPanel earnings={e} cardLimit={200} cardsUsed={60} remainingCredits={140} />));
    expect(html).toContain("Your profit");
    expect(html).toContain("₹4,000");
    expect(html).toContain("Investment earned back");
    expect(html).not.toContain("Left to earn back");
  });
});
