import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type Stripe from "stripe";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Subscribed!" };

export default async function SubscribeSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; mock?: string }>;
}) {
  const { session_id, mock } = await searchParams;
  if (!session_id && !mock) redirect("/");

  const session = await getSession();
  if (!session) redirect("/auth/signin");

  // Verify the checkout session and update user role (skipped for the mocked dev-mode flow)
  if (session_id && isStripeConfigured) {
    try {
      const checkoutSession = await stripe.checkout.sessions.retrieve(session_id, {
        expand: ["subscription"],
      });

      if (checkoutSession.payment_status === "paid") {
        const sub = checkoutSession.subscription as unknown as Stripe.Subscription;
        // current_period_end lives per-item, not on the subscription — same
        // as the webhook handler (this app only creates single-item subs).
        const currentPeriodEnd = sub.items.data[0]?.current_period_end;
        await db.user.update({
          where: { id: session.userId },
          data: {
            role: "PAID",
            stripeSubId: sub.id,
            subStatus: sub.status,
            subCurrentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd * 1000) : null,
          },
        });
        // No cookie re-issue needed (and none is possible during render):
        // getSession() reads role from the DB, so the upgrade is visible
        // to the nav and gated pages immediately.
      }
    } catch {
      // If verification fails, still show success (webhook will handle the rest)
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="w-16 h-16 rounded-full bg-brand-mint/30 border border-brand-mint flex items-center justify-center text-3xl mx-auto mb-6">
          ✓
        </div>
        <h1 className="font-heading font-bold text-2xl text-brand-green mb-3">You&apos;re subscribed!</h1>
        <p className="text-brand-brown/70 mb-6 leading-relaxed">
          Welcome to PCC membership. Explore full profiles and the private Community Dashboard, or head to Creative Jobs to see who’s hiring, apply for roles, and post openings.
        </p>
        {mock && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 mb-6 inline-block">
            Demo mode — payment was simulated. No real charge was made; connect Stripe to accept real payments.
          </p>
        )}
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/jobs" className="rounded-full bg-brand-green px-6 py-3 font-semibold text-brand-cream hover:bg-brand-green/90">
            Explore Creative Jobs
          </Link>
          <Link href="/directory" className="rounded-full border border-brand-green/25 px-6 py-3 font-semibold text-brand-green hover:bg-brand-green/5">
            Browse the directory
          </Link>
        </div>
      </div>
    </div>
  );
}
