import { plans } from "./billing-policy";

export type DisplayPrices = {
  monthly: string;
  annual: string;
  /** Percentage saved by paying yearly, or null when it can't be computed. */
  annualSavingPercent: number | null;
};

/** Advertised USD prices must agree with checkout validation. */
export const FALLBACK_PRICES: DisplayPrices = {
  monthly: `$${plans.monthly.cents / 100}`,
  annual: `$${plans.annual.cents / 100}`,
  annualSavingPercent: Math.round(100 * (1 - plans.annual.cents / (12 * plans.monthly.cents))),
};
