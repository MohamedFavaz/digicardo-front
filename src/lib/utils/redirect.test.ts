import { describe, expect, it } from "vitest";
import { redirectToPath } from "./redirect";

describe("redirectToPath", () => {
  it("sends a relative Location so the browser keeps its own host", () => {
    const res = redirectToPath("/admin/my-links", 303);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/admin/my-links");
  });

  it("defaults to 307", () => {
    expect(redirectToPath("/dashboard").status).toBe(307);
  });

  it("refuses addresses that would leave the site", () => {
    expect(redirectToPath("//evil.example/x").headers.get("location")).toBe("/");
    expect(redirectToPath("/\\evil.example").headers.get("location")).toBe("/");
    expect(redirectToPath("https://evil.example").headers.get("location")).toBe("/");
  });
});
