import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { isStripeConfigured, getDisplayPrices } from "@/lib/stripe";
import { createCheckoutSession, simulatePayment } from "@/lib/subscribe-actions";
import { PricingCard } from "@/components/PricingCard";
import AccessComparison from "@/components/AccessComparison";

export const metadata: Metadata = { title: "Subscribe" };

export default async function SubscribePage() {
  const session = await getSession();
  // 09/01 round: "can we make the subscription tab visible for admin login at
  // least". Admins already have access, so subscribing is meaningless for them —
  // but bouncing them to /directory meant the client could never actually look
  // at the page she's selling. Admins get it read-only instead; paid members,
  // who have nothing to review, still get sent back.
  const isAdminPreview = session?.role === "ADMIN";
  if (session?.role === "PAID") redirect("/directory");

  const prices = await getDisplayPrices();

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:space-y-10 sm:px-6 sm:py-12">
      {isAdminPreview && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <strong>Admin preview.</strong> This is what a signed-in visitor without a
          subscription sees. Your account already has full access, so the subscribe
          button is disabled here.
        </div>
      )}
      <header>
        <h1 className="mb-2 font-heading text-3xl font-bold text-brand-green">Subscribe to PCC</h1>
        <p className="text-brand-brown/75">
          Find your next role or build your next crew. Paid membership lets you see who’s hiring,
          apply for roles, and post openings directly on PCC. Monthly and yearly plans include the same access.
        </p>
      </header>

      <div className="space-y-3">
        <PricingCard
          isStripeConfigured={isStripeConfigured}
          prices={prices}
          monthlyAction={createCheckoutSession.bind(null, "monthly")}
          annualAction={createCheckoutSession.bind(null, "annual")}
          simulateAction={simulatePayment}
          preview={isAdminPreview}
          signupHref={session ? undefined : "/auth/signup?next=%2Fsubscribe"}
        />

        {session && !isStripeConfigured && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
            Stripe not configured yet — this is a demo flow. Payment will be simulated.
          </div>
        )}

        <div className="space-y-1 text-center text-sm text-brand-brown/75">
          {!session && (
            <p>
              Already have an account? <Link href="/auth/signin?next=%2Fsubscribe" className="font-semibold text-brand-green underline">Sign in</Link>
            </p>
          )}
          <p>Payments processed by Stripe. Cancel anytime.</p>
        </div>
      </div>

      <section aria-labelledby="compare-access">
        <h2 id="compare-access" className="mb-4 font-heading text-2xl font-bold text-brand-green">
          Compare free and paid access
        </h2>
        <AccessComparison />
        <p className="mt-4 text-sm text-brand-brown/75">
          Are you a creative?{" "}
          <Link href="/enroll" className="font-semibold text-brand-green underline underline-offset-4">
            Apply for a free directory listing
          </Link>
        </p>
      </section>
    </div>
  );
}
