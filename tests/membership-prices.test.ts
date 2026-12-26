import { afterEach, expect, it, vi } from "vitest";

const retrieve = vi.hoisted(() => vi.fn());
vi.mock("stripe", () => ({
  default: class { prices = { retrieve }; },
}));
vi.mock("next/cache", () => ({ unstable_cache: (read: () => unknown) => read }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  retrieve.mockReset();
});

it("advertises launch rates while preview is active even when Stripe still has old prices", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "mock");
  vi.stubEnv("STRIPE_PRICE_MONTHLY", "monthly");
  vi.stubEnv("STRIPE_PRICE_ANNUAL", "annual");
  vi.stubEnv("PUBLIC_LAUNCH", "false");
  const { getDisplayPrices } = await import("@/lib/stripe");
  expect(await getDisplayPrices()).toEqual({ monthly: "$6.99", annual: "$70", annualSavingPercent: 17 });
  expect(retrieve).not.toHaveBeenCalled();

  vi.stubEnv("PUBLIC_LAUNCH", "true");
  retrieve.mockResolvedValueOnce({ unit_amount: 899, currency: "usd" })
    .mockResolvedValueOnce({ unit_amount: 9000, currency: "usd" });
  expect(await getDisplayPrices()).toMatchObject({ monthly: "$6.99", annual: "$70" });
  expect(retrieve).not.toHaveBeenCalled();
});

it("uses the planned rates when Stripe is unavailable", async () => {
  vi.stubEnv("PUBLIC_LAUNCH", "true");
  vi.stubEnv("STRIPE_SECRET_KEY", "");
  const { getDisplayPrices } = await import("@/lib/stripe");
  expect(await getDisplayPrices()).toMatchObject({ monthly: "$6.99", annual: "$70" });
});

it("never opens the shared test account from production", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("PCC_LOCAL_STRIPE", "false");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_example");
  const { getStripe } = await import("@/lib/stripe");
  expect(() => getStripe()).toThrow();
});
