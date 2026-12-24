import { describe, expect, it } from "vitest";
import { orderSummary, validateProfile } from "@/lib/account";

describe("account", () => {
  it("counts total and pending orders", () => {
    expect(orderSummary([{ status: "pending" }, { status: "delivered" }, { status: "pending" }])).toEqual({ total: 3, pending: 2 });
  });
  it("rejects an invalid Bangladeshi phone", () => {
    expect(validateProfile({ full_name: "Rahim", phone: "12345", address: "", city: "" })).not.toBeNull();
    expect(validateProfile({ full_name: "Rahim", phone: "01712345678", address: "", city: "" })).toBeNull();
  });
});
