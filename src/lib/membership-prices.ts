export type DisplayPrices = {
  monthly: string;
  annual: string;
  /** Percentage saved by paying yearly, or null when it can't be computed. */
  annualSavingPercent: number | null;
};

/** USD prices for previews and when a Stripe lookup is unavailable. */
export const FALLBACK_PRICES: DisplayPrices = {
  monthly: "$6.99",
  annual: "$70",
  annualSavingPercent: 17,
};
