import Stripe from "stripe";
import { gateEnabled } from "./site-gate";
import { unstable_cache } from "next/cache";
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
    _stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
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

function formatAmount(unitAmount: number | null, currency: string): string | null {
  if (unitAmount == null) return null;
  const major = unitAmount / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    // Omit trailing cents for whole amounts.
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(major);
}

// Checkout is closed during private preview. Keep advertised launch prices
// independent of the Stripe IDs until public subscriptions open.
export async function getDisplayPrices(): Promise<DisplayPrices> {
  return gateEnabled() ? FALLBACK_PRICES : getStripeDisplayPrices();
}

const getStripeDisplayPrices = unstable_cache(
  async (): Promise<DisplayPrices> => {
    if (!isStripeConfigured || !PRICE_MONTHLY || !PRICE_ANNUAL) return FALLBACK_PRICES;

    try {
      const client = getStripe();
      const [monthly, annual] = await Promise.all([
        client.prices.retrieve(PRICE_MONTHLY),
        client.prices.retrieve(PRICE_ANNUAL),
      ]);

      const monthlyLabel = formatAmount(monthly.unit_amount, monthly.currency);
      const annualLabel = formatAmount(annual.unit_amount, annual.currency);

      const saving =
        monthly.unit_amount && annual.unit_amount
          ? Math.round((1 - annual.unit_amount / (monthly.unit_amount * 12)) * 100)
          : null;

      return {
        monthly: monthlyLabel ?? FALLBACK_PRICES.monthly,
        annual: annualLabel ?? FALLBACK_PRICES.annual,
        annualSavingPercent: saving && saving > 0 ? saving : null,
      };
    } catch (err) {
      console.error("Could not read prices from Stripe — showing fallback amounts.", err);
      return FALLBACK_PRICES;
    }
  },
  ["stripe-display-prices", PRICE_MONTHLY, PRICE_ANNUAL, JSON.stringify(FALLBACK_PRICES)],
  { revalidate: 3600, tags: ["stripe-prices"] }
);
