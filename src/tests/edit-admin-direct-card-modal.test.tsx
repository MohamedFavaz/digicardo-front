import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EditAdminDirectCardModal } from "@/components/admin/EditAdminDirectCardModal";

const card = { id: "01CARD", name: "Malabar Bakes", email: "malabar@shop.test", plan_price_paid: 999, plan_price_currency: "₹" };
const noop = () => {};

describe("EditAdminDirectCardModal", () => {
  it("renders nothing without a card", () => {
    expect(renderToStaticMarkup(<EditAdminDirectCardModal card={null} mode="fee" onClose={noop} onSaved={noop} />)).toBe("");
  });

  it("fee mode explains that Accounts revenue follows the edit", () => {
    const html = renderToStaticMarkup(<EditAdminDirectCardModal card={card} mode="fee" onClose={noop} onSaved={noop} />);
    expect(html).toContain("Edit fee");
    expect(html).toContain("Fee paid (₹)");
    expect(html).toContain("Accounts revenue is corrected");
    expect(html).toContain('type="number"');
    expect(html).not.toContain("New password");
  });

  it("login mode offers email and password and warns about sign-out", () => {
    const html = renderToStaticMarkup(<EditAdminDirectCardModal card={card} mode="login" onClose={noop} onSaved={noop} />);
    expect(html).toContain("Edit login details");
    expect(html).toContain("Login email");
    expect(html).toContain("New password");
    expect(html).toContain("signs them out on every device");
    expect(html).toContain("new-password");
    expect(html).not.toContain("Fee paid");
  });
});
