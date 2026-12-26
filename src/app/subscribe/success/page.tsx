import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { demoAllowed, verifiedSubscription } from "@/lib/billing-policy";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Subscription status" };

export default async function SubscribeSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; mock?: string }>;
}) {
  const { session_id, mock } = await searchParams;
  if (!session_id && !mock) redirect("/");

  const session = await getSession();
  if (!session) redirect("/auth/signin");

  const demo = demoAllowed() && !isStripeConfigured && mock === "1" && session.role === "PAID";
  let confirmed = demo;
  if (session_id && isStripeConfigured && session.role !== "ADMIN") {
    try {
      const checkout = await stripe.checkout.sessions.retrieve(session_id, { expand: ["subscription"] });
      const user = await db.user.findUnique({
        where: { id: session.userId }, select: { stripeCustomerId: true },
      });
      const sub = verifiedSubscription(checkout, session.userId, user?.stripeCustomerId ?? null);
      if (sub && user) {
        const end = sub.items.data[0]?.current_period_end;
        const result = await db.user.updateMany({
          where: { id: session.userId, stripeCustomerId: user.stripeCustomerId, role: { not: "ADMIN" } },
          data: {
            role: "PAID", stripeSubId: sub.id, subStatus: sub.status,
            subCurrentPeriodEnd: end ? new Date(end * 1000) : null,
          },
        });
        confirmed = result.count === 1;
      }
    } catch {
      console.error("[billing] Could not verify subscription");
    }
  }

  if (!confirmed) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <h1 className="font-heading text-2xl text-brand-green mb-3">Subscription not confirmed</h1>
          <p role="status" className="text-brand-brown mb-6">
            We couldn’t confirm your payment. If you’ve already paid, check your account before trying again.
          </p>
          <Link href="/account" className="text-brand-green underline">Check my account</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <div className="w-16 h-16 rounded-full bg-brand-mint/30 border border-brand-mint flex items-center justify-center text-3xl mx-auto mb-6">
          ✓
        </div>
        <h1 className="font-heading font-bold text-2xl text-brand-green mb-3">You&apos;re subscribed!</h1>
        <p className="text-brand-brown/70 mb-6 leading-relaxed">
          Welcome to the full Pakistani Creative Collective. You now have access to all profiles, search & filter, and contact requests.
        </p>
        {demo && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 mb-6 inline-block">
            Demo mode — payment was simulated. No real charge was made; connect Stripe to accept real payments.
          </p>
        )}
        <Link
          href="/directory"
          className="inline-block bg-brand-green hover:bg-brand-green/90 text-brand-cream font-semibold px-6 py-3 rounded-full transition-colors"
        >
          Browse the full directory →
        </Link>
      </div>
    </div>
  );
}
