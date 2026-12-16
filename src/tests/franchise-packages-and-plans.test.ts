import { describe, it, expect } from "vitest";
import { defaultRenewalPlan, renewBody, type RenewalPlan } from "@/lib/franchise/renewalPlans";
import { createFranchiseCardSchema, createFranchiseSchema } from "@/lib/zod/franchise";

const own: RenewalPlan = { id: "own:01OWNPLAN0000000000000000A", planId: "01OWNPLAN0000000000000000A", own: true, name: "Basic Card", months: 12, price: 300, currency_symbol: "₹", is_default: true };
const admin: RenewalPlan = { id: "01ADMINPLAN0000000000000AB", planId: "01ADMINPLAN0000000000000AB", own: false, name: "1 Year", months: 12, price: 999, currency_symbol: "₹" };

describe("renewal plans", () => {
  it("sends the franchise's own plan as franchise_plan_id and an admin plan as validity_plan_id", () => {
    expect(renewBody(own, 300)).toEqual({ franchise_plan_id: own.planId, amount: 300 });
    expect(renewBody(admin, 999)).toEqual({ validity_plan_id: admin.planId, amount: 999 });
  });

  it("starts on the franchise's own plan when it has one", () => {
    expect(defaultRenewalPlan([own, admin])).toBe(own.id);
    expect(defaultRenewalPlan([admin])).toBe(admin.id);
    expect(defaultRenewalPlan([])).toBe("");
  });
});

describe("create franchise", () => {
  const base = { name: "Kochi Cards", email: "owner@kochi.test", password: "Password123!" };

  it("needs card credits or a package", () => {
    expect(createFranchiseSchema.safeParse(base).success).toBe(false);
    expect(createFranchiseSchema.safeParse({ ...base, card_limit: "50" }).success).toBe(true);
    expect(createFranchiseSchema.safeParse({ ...base, franchise_package_id: "01PACKAGE0000000000000000A" }).success).toBe(true);
  });
});

describe("franchise card", () => {
  it("keeps the chosen own plan in the request", () => {
    const parsed = createFranchiseCardSchema.safeParse({
      customer_name: "Asha",
      customer_email: "asha@customer.test",
      username: "asha-card",
      password: "Password123!",
      franchise_plan_id: own.planId,
      sale_amount: "300",
    });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.franchise_plan_id).toBe(own.planId);
  });
});
