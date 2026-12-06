import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { updateUserAccount } from "@/lib/admin-user-actions";
import { isMissingSchemaError } from "@/lib/db-availability";
import { APPLICATION_STATUSES, jobsMigrationFallback } from "@/lib/jobs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "User Details · Admin" };
export const dynamic = "force-dynamic";

const input = "w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-100";

export default async function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect(`/auth/signin?next=%2Fadmin%2Fusers%2F${id}`);
  if (session.role !== "ADMIN") redirect("/directory");
  const user = await db.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, createdAt: true,
      creative: { select: { id: true, firstName: true, lastName: true, status: true } } },
  });
  if (!user) notFound();
  let newsletterConsent = false;
  let newsletterAvailable = true;
  try {
    const subscription = await db.newsletterSubscription.findUnique({ where: { userId: user.id }, select: { optedIn: true } });
    newsletterConsent = subscription?.optedIn ?? false;
  } catch (error) { if (isMissingSchemaError(error)) newsletterAvailable = false; else throw error; }

  const jobApplications = await db.jobApplication.findMany({
    where: { applicantId: id },
    orderBy: { createdAt: "desc" },
    select: { status: true, job: { select: { id: true, title: true } } },
  }).catch(jobsMigrationFallback);

  return <div className="max-w-2xl">
    <Link href="/admin/users" className="text-xs text-stone-500 hover:text-stone-300">← Back to Users</Link>
    <h2 className="text-lg font-semibold text-white mt-2 mb-6">User account</h2>
    <form action={updateUserAccount} className="bg-stone-900 border border-stone-800 rounded-xl p-5 space-y-4">
      <input type="hidden" name="id" value={user.id} />
      <label className="block text-xs text-stone-400">Username / account name
        <input name="name" required minLength={2} defaultValue={user.name ?? ""} className={`${input} mt-1`} />
      </label>
      <label className="block text-xs text-stone-400">Email
        <input name="email" type="email" required defaultValue={user.email} className={`${input} mt-1`} />
      </label>
      {newsletterAvailable ? <>
        <input type="hidden" name="newsletterPrefsAvailable" value="1" />
        <label className="flex items-start gap-2 text-sm text-stone-300"><input type="checkbox" name="newsletterConsent" defaultChecked={newsletterConsent} className="mt-1 accent-emerald-500" />
          <span>Opted in to occasional PCC newsletters</span>
        </label>
      </> : <p className="text-xs text-amber-300">Newsletter preferences are available after the newsletter database migration is applied.</p>}
      <p className="text-xs text-stone-500">Role: {user.role} · Joined {new Date(user.createdAt).toLocaleDateString()}</p>
      <button className="bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold px-4 py-2 rounded-lg">Save account details</button>
    </form>
    <section className="mt-5 bg-stone-900 border border-stone-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-white mb-2">Creative record</h3>
      {user.creative ? <Link href={`/admin/applications/${user.creative.id}`} className="text-sm text-emerald-400 hover:text-emerald-300 underline-offset-2 hover:underline">
        {user.creative.firstName} {user.creative.lastName} · {user.creative.status} — view and edit profile →
      </Link> : <p className="text-sm text-stone-500">This account is not linked to a creative profile.</p>}
    </section>
    {jobApplications && jobApplications.length > 0 && (
      <section className="mt-5 rounded-xl border border-stone-800 bg-stone-900 p-5">
        <h3 className="mb-3 text-sm font-semibold text-white">Job applications</h3>
        <ul className="space-y-2 text-sm">
          {jobApplications.map(({ job, status }) => (
            <li key={job.id} className="flex flex-wrap justify-between gap-2">
              <Link href={`/jobs/${job.id}`} className="break-words text-brand-mint hover:underline">{job.title}</Link>
              <span className="text-stone-200">{APPLICATION_STATUSES[status]}</span>
            </li>
          ))}
        </ul>
      </section>
    )}
  </div>;
}
