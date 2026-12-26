import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { logoutAction } from "@/lib/auth-actions";
import { manageSubscriptionPortal, createCheckoutSession, simulatePayment } from "@/lib/subscribe-actions";
import { demoAllowed } from "@/lib/billing-policy";
import { getDisplayPrices, isStripeConfigured } from "@/lib/stripe";
import { toggleProfileBookmark, togglePostBookmark } from "@/lib/bookmark-actions";
import { ProfileEditForm } from "@/components/ProfileEditForm";
import ProfileTags from "@/components/ProfileTags";
import SupportForm from "@/components/SupportForm";
import { PricingCard } from "@/components/PricingCard";
import { getCreativeLocationMap } from "@/lib/creative-locations";

export const metadata: Metadata = { title: "My Account" };
export const dynamic = "force-dynamic";

const ALL_TABS = [
  { id: "account", label: "Account" },
  { id: "subscribe", label: "Subscribe" },
  { id: "bookmarks", label: "Bookmarks" },
  { id: "profile", label: "My Profile" },
  { id: "support", label: "Customer Support" },
] as const;

// Kept in sync with src/app/subscribe/page.tsx's own list — same plan, same copy.
const SUBSCRIBE_FEATURES = [
  "Full creative profiles including headshots",
  "Search & filter by role, level, availability, language",
  "Submit contact requests — routed through Aneesa Talks",
  "Rate information (where creatives opt in)",
  "All social and portfolio links",
  "Access to the private Community Dashboard",
];

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; type?: string; billing?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/auth/signin");

  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user) redirect("/auth/signin");

  const myCreative = await db.creative.findFirst({ where: { userId: session.userId } });
  const myLocations = myCreative ? (await getCreativeLocationMap([myCreative])).get(myCreative.id) ?? [] : [];
  const isPaid = session.role === "PAID" || session.role === "ADMIN";
  const onTrial = session.trial === true;
  const prices = await getDisplayPrices();

  // The Subscribe tab only makes sense for someone who isn't already paid —
  // a paid member manages their plan from the Account tab's "Manage
  // Subscription" portal link instead.
  const TABS = isPaid ? ALL_TABS.filter((t) => t.id !== "subscribe") : ALL_TABS;
  const { tab: rawTab, type: rawType, billing } = await searchParams;
  const tab = TABS.some((t) => t.id === rawTab) ? rawTab! : "account";
  const bookmarkType = rawType === "posts" ? "posts" : "profiles";

  return (
    <div className="play-dashboard max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="font-heading font-bold text-2xl text-brand-green mb-8">My Account</h1>

      <div className="bg-white rounded-2xl p-2 inline-flex gap-1 mb-6 flex-wrap">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/account?tab=${t.id}`}
            className={`text-sm font-semibold px-4 py-2 rounded-xl transition-colors ${
              tab === t.id ? "bg-brand-green text-brand-cream" : "text-brand-brown/60 hover:text-brand-brown"
            }`}
          >
            {t.label}
          </Link>
        ))}
        {isPaid && (
          <Link href="/account/jobs" className="rounded-xl px-4 py-2 text-sm font-semibold text-brand-brown/60 hover:text-brand-brown">
            Jobs
          </Link>
        )}
      </div>

      {tab === "account" && (
        <>
          <div className="bg-white border border-brand-green/10 rounded-2xl p-6 mb-6">
            <h2 className="font-semibold text-brand-green mb-4">Account Details</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-brand-brown/50">Name</dt>
                <dd className="text-brand-brown/90">{user.name ?? "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-brand-brown/50">Email</dt>
                <dd className="text-brand-brown/90">{user.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-brand-brown/50">Access</dt>
                <dd>
                  <span className={`text-xs px-2 py-0.5 rounded-full border ${
                    session.role === "PAID"
                      ? "text-brand-green bg-brand-mint/20 border-brand-mint"
                      : user.role === "ADMIN"
                      ? "text-amber-700 bg-amber-50 border-amber-300"
                      : "text-brand-brown/60 bg-brand-green/5 border-brand-green/15"
                  }`}>
                    {onTrial ? "Private preview · complimentary access until public launch" : user.role === "PAID" ? "Paid subscriber" : user.role === "ADMIN" ? "Admin" : "Free"}
                  </span>
                </dd>
              </div>
              {user.subCurrentPeriodEnd && (
                <div className="flex justify-between">
                  <dt className="text-brand-brown/50">Subscription renews</dt>
                  <dd className="text-brand-brown/90">{new Date(user.subCurrentPeriodEnd).toLocaleDateString()}</dd>
                </div>
              )}
            </dl>
          </div>

          {billing === "unavailable" && (
            <p role="alert" className="mb-4 text-brand-green">
              Subscription management is temporarily unavailable. Please try again later.
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {user.role === "PAID" && user.stripeCustomerId && (
              <form action={manageSubscriptionPortal}>
                <button className="text-sm bg-brand-green/5 hover:bg-brand-green/10 border border-brand-green/20 text-brand-brown/80 px-5 py-2.5 rounded-full transition-colors">
                  Manage Subscription
                </button>
              </form>
            )}
            {user.role === "UNPAID" && !onTrial && (
              <Link
                href="/account?tab=subscribe"
                className="text-sm bg-brand-green hover:bg-brand-green/90 text-brand-cream font-semibold px-5 py-2.5 rounded-full transition-colors"
              >
                Subscribe — from {prices.monthly}/month
              </Link>
            )}
            <form action={logoutAction}>
              <button className="text-sm text-brand-brown/50 hover:text-brand-brown transition-colors px-2 py-2.5">
                Sign out
              </button>
            </form>
          </div>
        </>
      )}

      {tab === "support" && <SupportForm />}

      {tab === "subscribe" && !isPaid && (
        <div>
          <p className="text-brand-brown/70 text-sm mb-6">
            Unlock full profiles, search &amp; filter, and contact requests. Pick monthly or yearly
            billing — access is identical either way.
          </p>

          {!isStripeConfigured && !demoAllowed() ? (
            <p role="alert" className="mb-4 text-brand-green">
              Checkout is temporarily unavailable. Please try again later.
            </p>
          ) : <PricingCard
            isStripeConfigured={isStripeConfigured}
            prices={prices}
            monthlyAction={createCheckoutSession.bind(null, "monthly")}
            annualAction={createCheckoutSession.bind(null, "annual")}
            simulateAction={simulatePayment}
          />}

          {!isStripeConfigured && demoAllowed() && (
            <div className="text-xs text-amber-700 bg-amber-50 border border-amber-300 rounded-lg px-3 py-2 mb-6 max-w-md text-center">
              Stripe not configured yet — this is a demo flow. Payment will be simulated.
            </div>
          )}

          <div className="bg-brand-green/5 border border-brand-green/10 rounded-2xl p-6 max-w-md">
            <p className="text-sm font-semibold text-brand-green mb-3">What&apos;s included</p>
            <ul className="space-y-2 text-sm text-brand-brown/80">
              {SUBSCRIBE_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <span className="text-brand-green shrink-0">✓</span> {f}
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-brand-brown/40 mt-4">Payments processed securely by Stripe. Cancel anytime.</p>
        </div>
      )}

      {tab === "bookmarks" && (
        <div>
          {!isPaid ? (
            <p className="text-brand-brown/70 text-sm">
              Bookmarking profiles and posts is available to paid members.{" "}
              <Link href="/account?tab=subscribe" className="text-brand-green font-semibold hover:underline">Subscribe →</Link>
            </p>
          ) : (
            <>
              <div className="flex gap-2 mb-6">
                <Link
                  href="/account?tab=bookmarks&type=profiles"
                  className={`text-sm font-semibold px-4 py-1.5 rounded-full border transition-colors ${
                    bookmarkType === "profiles" ? "bg-brand-mint text-brand-green border-brand-mint" : "border-brand-green/20 text-brand-brown/60 hover:text-brand-brown"
                  }`}
                >
                  Profiles
                </Link>
                <Link
                  href="/account?tab=bookmarks&type=posts"
                  className={`text-sm font-semibold px-4 py-1.5 rounded-full border transition-colors ${
                    bookmarkType === "posts" ? "bg-brand-mint text-brand-green border-brand-mint" : "border-brand-green/20 text-brand-brown/60 hover:text-brand-brown"
                  }`}
                >
                  Posts
                </Link>
              </div>

              {bookmarkType === "profiles" ? <BookmarkedProfiles userId={user.id} /> : <BookmarkedPosts userId={user.id} />}
            </>
          )}
        </div>
      )}

      {tab === "profile" && (
        <div>
          {!myCreative ? (
            <p className="text-brand-brown/70 text-sm">
              You don&apos;t have a linked PCC directory profile yet. If you&apos;ve applied and been
              approved, make sure your application used this account&apos;s email — otherwise{" "}
              <a href="/enroll" className="text-brand-green font-semibold hover:underline">apply to join →</a>
            </p>
          ) : myCreative.status !== "APPROVED" ? (
            <p className="text-brand-brown/70 text-sm">
              Your profile is currently <strong className="text-brand-brown">{myCreative.status.toLowerCase()}</strong> —
              editing is available once it&apos;s approved.
            </p>
          ) : (
            <>
              <ProfileTags initial={myCreative.roles} />
              <ProfileEditForm creative={myCreative} locations={myLocations} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

async function BookmarkedProfiles({ userId }: { userId: string }) {
  const bookmarks = await db.bookmark.findMany({
    where: { userId, type: "PROFILE" },
    include: { creative: true },
    orderBy: { createdAt: "desc" },
  });
  const profiles = bookmarks.filter((b) => b.creative);
  const locationMap = await getCreativeLocationMap(profiles.flatMap((b) => b.creative ? [b.creative] : []));

  if (profiles.length === 0) {
    return <p className="text-brand-brown/50 text-sm">No bookmarked profiles yet. Browse the directory and save profiles you want to find again.</p>;
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {profiles.map((b) => (
        <div key={b.id} className="bg-white rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <Link href={`/directory/${b.creative!.slug}`} className="font-semibold text-brand-green hover:underline">
              {b.creative!.firstName} {b.creative!.lastName}
            </Link>
            {(locationMap.get(b.creative!.id) ?? []).length > 0 && <p className="text-xs text-brand-brown/50 mt-0.5">{locationMap.get(b.creative!.id)!.join(" · ")}</p>}
          </div>
          <form action={async () => { "use server"; await toggleProfileBookmark(b.creative!.id); }}>
            <button className="text-xs text-brand-brown/40 hover:text-red-500 transition-colors" aria-label="Remove bookmark">✕</button>
          </form>
        </div>
      ))}
    </div>
  );
}

async function BookmarkedPosts({ userId }: { userId: string }) {
  const bookmarks = await db.bookmark.findMany({
    where: { userId, type: "POST" },
    include: { post: { include: { creative: true } } },
    orderBy: { createdAt: "desc" },
  });
  const posts = bookmarks.filter((b) => b.post);

  if (posts.length === 0) {
    return <p className="text-brand-brown/50 text-sm">No bookmarked posts yet. Save posts from the Community Dashboard to find them here.</p>;
  }

  return (
    <div className="space-y-3">
      {posts.map((b) => (
        <div key={b.id} className="bg-white rounded-xl p-5 flex items-start justify-between gap-3">
          <div>
            <Link href="/community" className="font-semibold text-brand-green hover:underline">{b.post!.title}</Link>
            <p className="text-xs text-brand-brown/50 mt-0.5">
              {b.post!.creative.firstName} {b.post!.creative.lastName}
            </p>
          </div>
          <form action={async () => { "use server"; await togglePostBookmark(b.post!.id); }}>
            <button className="text-xs text-brand-brown/40 hover:text-red-500 transition-colors" aria-label="Remove bookmark">✕</button>
          </form>
        </div>
      ))}
    </div>
  );
}
