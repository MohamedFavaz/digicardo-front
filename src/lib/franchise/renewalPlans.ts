import { franchiseApi } from "@/lib/franchise/api";

/**
 * Plans a franchise card can be renewed on: the franchise's own plans (its prices) first, then the
 * admin's validity plans. `id` is unique across both ("own:<id>" for the franchise's own plans).
 */
export interface RenewalPlan {
  id: string;
  planId: string;
  own: boolean;
  name: string;
  months: number;
  price: number;
  currency_symbol: string;
  is_default?: boolean;
}

export async function loadRenewalPlans(): Promise<RenewalPlan[]> {
  const [own, admin] = await Promise.all([
    franchiseApi<{ id: string; name: string; months: number; price: number | string }[]>("franchise/card-plans?active=1")
      .then((r) => r.data)
      .catch(() => []),
    franchiseApi<{ id: string; name: string; months: number; price: number | string; currency_symbol: string; is_default?: boolean }[]>("franchise/cards/plans")
      .then((r) => r.data)
      .catch(() => []),
  ]);

  return [
    ...own.map((p, i) => ({ id: `own:${p.id}`, planId: p.id, own: true, name: p.name, months: p.months, price: Number(p.price), currency_symbol: "₹", is_default: i === 0 })),
    ...admin.map((p) => ({ id: p.id, planId: p.id, own: false, name: p.name, months: p.months, price: Number(p.price), currency_symbol: p.currency_symbol, is_default: own.length === 0 && p.is_default })),
  ];
}

/** The plan to start on: the franchise's first own plan, else its default, else 1 year. */
export function defaultRenewalPlan(plans: RenewalPlan[]): string {
  return plans.find((p) => p.is_default)?.id ?? plans.find((p) => p.months === 12)?.id ?? plans[0]?.id ?? "";
}

/** Body for POST franchise/cards/{id}/renew. */
export function renewBody(plan: RenewalPlan, amount: number): Record<string, unknown> {
  return plan.own ? { franchise_plan_id: plan.planId, amount } : { validity_plan_id: plan.planId, amount };
}
