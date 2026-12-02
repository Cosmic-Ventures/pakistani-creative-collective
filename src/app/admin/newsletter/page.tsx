import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/lib/db";
import { isMissingSchemaError } from "@/lib/db-availability";
import { dateToEastern, formatEastern } from "@/lib/eastern-time";
import { cancelScheduledEmail, deleteScheduledEmail } from "@/lib/scheduled-email-actions";
import ScheduledEmailForm from "@/components/admin/ScheduledEmailForm";

export const metadata: Metadata = { title: "Newsletter · Admin" };
export const dynamic = "force-dynamic";
const SEGMENT = "newsletter-opted-in";
const styles: Record<string, string> = {
  draft: "text-stone-400 bg-stone-800 border-stone-700", scheduled: "text-emerald-400 bg-emerald-950/40 border-emerald-700/40",
  sending: "text-amber-400 bg-amber-950/40 border-amber-700/40", sent: "text-sky-400 bg-sky-950/40 border-sky-700/40", cancelled: "text-stone-500 bg-stone-900 border-stone-800",
};

export default async function NewsletterPage({ searchParams }: { searchParams: Promise<{ edit?: string; new?: string }> }) {
  const { edit, new: isNew } = await searchParams;
  let emails;
  let recipients = 0;
  try {
    [emails, recipients] = await Promise.all([
      db.scheduledEmail.findMany({ where: { segmentId: SEGMENT }, orderBy: { sendAt: "asc" } }),
      db.newsletterSubscription.count({ where: { optedIn: true } }),
    ]);
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
    return <div><h2 className="text-lg font-semibold text-white">Newsletter</h2><p className="mt-3 max-w-2xl rounded-lg border border-amber-800/60 bg-amber-950/30 px-4 py-3 text-sm text-amber-300">The newsletter needs database migrations before it can be used. Apply migrations through <code>20261201120000_newsletter_and_multiple_locations</code> first; this page won&apos;t write to the live database automatically.</p></div>;
  }
  const current = edit ? emails.find((e) => e.id === edit) : undefined;
  const showForm = Boolean(current) || isNew === "1";
  const initial = current
    ? { id: current.id, name: current.name, segmentId: SEGMENT, subject: current.subject, preheader: current.preheader, body: current.body, sendAtEastern: dateToEastern(current.sendAt) }
    : { name: "", segmentId: SEGMENT, subject: "", preheader: "", body: "", sendAtEastern: "" };

  return <div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-white">Newsletter</h2><p className="mt-1 text-xs text-stone-500">One-time scheduled issues go to opted-in accounts only. Scheduled times use New York time.</p></div>
      <Link href="/admin/newsletter?new=1" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600">Create newsletter</Link></div>
    <p className="mb-6 rounded-lg border border-stone-800 bg-stone-900 px-4 py-3 text-sm text-stone-300">Current audience: <strong className="text-emerald-300">{recipients}</strong> opted-in account{recipients === 1 ? "" : "s"}. New signups are unchecked by default. Every sent issue includes an unsubscribe link.</p>
    {showForm && <section className="mb-10"><h3 className="mb-3 text-sm font-semibold text-white">{current ? `Edit: ${current.name}` : "New newsletter issue"}</h3>
      <ScheduledEmailForm key={current?.id ?? "new-newsletter"} initial={initial} segments={[]} lockedSegmentId={SEGMENT} /></section>}
    <div className="overflow-hidden rounded-xl border border-stone-800 bg-stone-900"><table className="w-full text-sm"><thead><tr className="border-b border-stone-800 text-left text-xs uppercase tracking-wide text-stone-500"><th className="px-4 py-3 font-medium">Issue</th><th className="px-4 py-3 font-medium">Send time</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead><tbody>
      {emails.map((email) => { const editable = ["draft", "scheduled", "cancelled"].includes(email.status); return <tr key={email.id} className="border-b border-stone-800/60 last:border-0"><td className="px-4 py-3"><p className="text-stone-200">{email.name}</p><p className="text-xs text-stone-500">{email.subject}</p></td><td className="whitespace-nowrap px-4 py-3 text-xs text-stone-400">{email.status === "sent" && email.sentAt ? `Sent ${formatEastern(email.sentAt)} to ${email.sentCount} of ${email.recipientCount}` : formatEastern(email.sendAt)}</td><td className="px-4 py-3"><span className={`rounded-full border px-2 py-0.5 text-xs ${styles[email.status] ?? styles.draft}`}>{email.status}</span></td><td className="flex items-center gap-3 px-4 py-3 text-xs">{editable && <Link href={`/admin/newsletter?edit=${email.id}`} className="text-emerald-400 hover:text-emerald-300">Edit</Link>}{email.status === "scheduled" && <form action={cancelScheduledEmail}><input type="hidden" name="id" value={email.id}/><button className="text-amber-400">Cancel</button></form>}{["draft", "cancelled"].includes(email.status) && <form action={deleteScheduledEmail}><input type="hidden" name="id" value={email.id}/><button className="text-red-400">Delete</button></form>}</td></tr>; })}
      {emails.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-stone-600">No newsletter issues yet.</td></tr>}
    </tbody></table></div>
  </div>;
}
