import type Stripe from "stripe";

export const plans = {
  monthly: { cents: 699, interval: "month" },
  annual: { cents: 7000, interval: "year" },
} as const;

export function matchesPlan(price: Stripe.Price, plan: keyof typeof plans) {
  const expected = plans[plan];
  return price.active && price.currency === "usd" && price.unit_amount === expected.cents &&
    price.billing_scheme === "per_unit" && !price.transform_quantity &&
    price.recurring?.interval === expected.interval && price.recurring.interval_count === 1 &&
    price.recurring.usage_type === "licensed";
}

export function verifiedSubscription(
  checkout: Stripe.Checkout.Session,
  userId: string,
  customerId: string | null,
) {
  const sub = checkout.subscription;
  if (!customerId || checkout.mode !== "subscription" || checkout.status !== "complete" ||
    checkout.payment_status !== "paid" || checkout.metadata?.userId !== userId ||
    checkout.customer !== customerId || !sub || typeof sub === "string" ||
    sub.customer !== customerId || sub.status !== "active") return null;
  return sub;
}

export function productionBilling() {
  return process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
}

export function demoAllowed() {
  return !process.env.VERCEL_ENV && (process.env.NODE_ENV === "test" ||
    (process.env.NODE_ENV === "development" && /^postgresql:\/\/[^/]*@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL ?? "")));
}
