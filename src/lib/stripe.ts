import Stripe from "stripe";
import { productionBilling } from "./billing-policy";

import { FALLBACK_PRICES, type DisplayPrices } from "./membership-prices";

export type { DisplayPrices } from "./membership-prices";

export const isStripeConfigured = !!process.env.STRIPE_SECRET_KEY;

// Lazy initialization to avoid build-time errors when env vars aren't set
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY is not set");
    }
    const key = process.env.STRIPE_SECRET_KEY;
    const local = process.env.PCC_LOCAL_STRIPE === "true";
    if (local && (process.env.VERCEL_ENV || process.env.NODE_ENV !== "development" || key !== "sk_test_local_only" ||
        process.env.STRIPE_WEBHOOK_SECRET !== "whsec_local_only" ||
        process.env.NEXT_PUBLIC_APP_URL !== "http://127.0.0.1:3491" ||
        !process.env.DATABASE_URL?.startsWith("postgresql://pccqa@127.0.0.1:54833/"))) {
      throw new Error("Local billing requires the isolated QA environment.");
    }
    if (!local && (!productionBilling() || !/^(sk|rk)_live_/.test(key))) {
      throw new Error("Billing is unavailable outside the configured live or local environment.");
    }
    _stripe = new Stripe(key, {
      ...(local ? { host: "127.0.0.1", port: 3492, protocol: "http" as const, maxNetworkRetries: 0 } : {}),
      apiVersion: "2026-04-22.dahlia",
    });
  }
  return _stripe;
}

// Convenience export — use getStripe() at call-site in server actions / route handlers
export const stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    return (getStripe() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

// Price IDs — set these after creating products in your Stripe dashboard.
// Both plans grant identical PAID access; the only difference is billing cadence.
// The amounts themselves live on the Stripe Price objects, not here.
export const PRICE_MONTHLY = process.env.STRIPE_PRICE_MONTHLY ?? "";
export const PRICE_ANNUAL = process.env.STRIPE_PRICE_ANNUAL ?? "";

export async function getDisplayPrices(): Promise<DisplayPrices> {
  return FALLBACK_PRICES;
}
