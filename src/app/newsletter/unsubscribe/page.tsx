import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { verifyNewsletterToken } from "@/lib/newsletter-consent";
import { unsubscribeFromNewsletter } from "@/lib/newsletter-actions";
import { isMissingSchemaError } from "@/lib/db-availability";

export const metadata: Metadata = { title: "Newsletter Preferences" };
export const dynamic = "force-dynamic";

export default async function NewsletterUnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string }> }) {
  const { token = "", done } = await searchParams;
  const id = verifyNewsletterToken(token);
  let subscribed = false;
  let available = true;
  try { subscribed = id ? Boolean((await db.newsletterSubscription.findUnique({ where: { userId: id }, select: { optedIn: true } }))?.optedIn) : false; }
  catch (error) { if (isMissingSchemaError(error)) available = false; else throw error; }
  return <div className="newsletter mx-auto max-w-xl px-4 py-20 text-center">
    <h1 className="font-heading text-2xl font-bold text-brand-green">Newsletter preferences</h1>
    {!available ? <p className="mt-4 text-brand-brown/70">Newsletter preferences are not available yet.</p> : done ? <p className="mt-4 text-brand-brown/70">You have been unsubscribed from PCC newsletters.</p> : id && subscribed ? <>
      <p className="mt-4 text-brand-brown/70">Confirm that you no longer want occasional PCC newsletters.</p>
      <form action={unsubscribeFromNewsletter} className="mt-6"><input type="hidden" name="token" value={token} /><button className="rounded-full bg-brand-green px-6 py-3 font-semibold text-brand-cream">Unsubscribe</button></form>
    </> : <p className="mt-4 text-brand-brown/70">This link is invalid or your email preferences have already been updated.</p>}
    <Link href="/" className="mt-8 inline-block text-sm text-brand-green underline">Return to PCC</Link>
  </div>;
}
