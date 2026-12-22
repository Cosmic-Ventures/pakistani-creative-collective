import type Stripe from "stripe";
import { expect, it } from "vitest";
import { matchesPlan, verifiedSubscription } from "@/lib/billing-policy";

const sub = { customer: "cus", status: "active" };
const checkout = {
  mode: "subscription", status: "complete", payment_status: "paid",
  metadata: { userId: "member" }, customer: "cus", subscription: sub,
};
it("confirms the signed-in customer's paid active subscription", () => {
  expect(verifiedSubscription(checkout as Stripe.Checkout.Session, "member", "cus")).toBe(sub);
});
it.each([
  { payment_status: "unpaid" }, { status: "open" }, { customer: "other" },
  { metadata: { userId: "other" } }, { subscription: null },
  { subscription: { ...sub, status: "canceled" } }, { subscription: { ...sub, customer: "other" } },
])("does not confirm an invalid session %o", (change) => {
  expect(verifiedSubscription({ ...checkout, ...change } as Stripe.Checkout.Session, "member", "cus")).toBeNull();
});
const annual = {
  active: true, currency: "usd", unit_amount: 7000, billing_scheme: "per_unit",
  recurring: { interval: "year", interval_count: 1, usage_type: "licensed" },
};
it.each([{ unit_amount: 8000 }, { currency: "cad" }, { active: false },
  { recurring: { ...annual.recurring, interval: "month" } },
  { recurring: { ...annual.recurring, interval_count: 2 } }])("blocks invalid annual prices %o", change => {
  expect(matchesPlan({ ...annual, ...change } as Stripe.Price, "annual")).toBeFalsy();
});
