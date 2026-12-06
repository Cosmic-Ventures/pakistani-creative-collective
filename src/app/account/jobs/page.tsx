import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { jobBack, jobButton, jobPanel } from "@/components/jobs/job-styles";
import { db } from "@/lib/db";
import { APPLICATION_STATUSES, hasJobsAccess, JOBS_UNAVAILABLE, jobsMigrationFallback } from "@/lib/jobs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "My Jobs" };

const statusDescriptions = {
  IN_REVIEW: "Your application was received and is still open for consideration.",
  INTERESTED: "The hiring member would like to consider your application further.",
  PASSED: "The hiring member has decided to move forward without your application.",
} satisfies Record<keyof typeof APPLICATION_STATUSES, string>;

const statusBadge = "w-fit rounded-full bg-brand-green/8 px-4 py-1.5 text-sm font-semibold text-brand-green";

export default async function MyJobsPage({ searchParams }: PageProps<"/account/jobs">) {
  const session = await getSession();
  if (!session) redirect("/auth/signin?next=%2Faccount%2Fjobs");
  if (!hasJobsAccess(session.role)) redirect("/account?tab=subscribe");

  const { tab } = await searchParams;
  const applied = tab === "applied";
  const postedJobs = !applied ? await db.jobPosting.findMany({
    where: { posterId: session.userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true, closedAt: true,
      _count: { select: { applications: true } },
    },
  }).catch(jobsMigrationFallback) : null;
  const applications = applied ? await db.jobApplication.findMany({
    where: { applicantId: session.userId },
    orderBy: { createdAt: "desc" },
    select: {
      status: true,
      job: { select: { id: true, title: true, posterName: true, location: true } },
    },
  }).catch(jobsMigrationFallback) : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      <Link href="/account" className={jobBack}>← Account dashboard</Link>
      <header className="mb-5 mt-5 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-4xl text-brand-green">My jobs</h1>
        <Link href="/jobs/new" className={jobButton}>Post a role</Link>
      </header>
      <nav aria-label="My jobs sections" className="mb-6 flex gap-2 border-b border-brand-green/15 pb-3">
        {[
          { label: "Posted roles", href: "/account/jobs", active: !applied },
          { label: "Applied", href: "/account/jobs?tab=applied", active: applied },
        ].map(({ label, href, active }) => (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={`rounded-full px-4 py-2 text-sm font-semibold text-brand-green ${active ? "bg-brand-mint" : "hover:bg-brand-green/5"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <section aria-labelledby="application-status-guide" className={`${jobPanel} mb-5`}>
        <h2 id="application-status-guide" className="font-heading text-2xl text-brand-green">What application statuses mean</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3 sm:gap-5">
          {Object.entries(statusDescriptions).map(([status, description]) => (
            <div key={status}>
              <dt className={statusBadge}>{APPLICATION_STATUSES[status as keyof typeof APPLICATION_STATUSES]}</dt>
              <dd className="mt-2 leading-relaxed text-brand-brown/85">{description}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 border-t border-brand-green/15 pt-3 text-sm text-brand-brown/80">
          Hiring members confirm interview invitations and offers directly.
        </p>
      </section>
      {(postedJobs === undefined || applications === undefined) && <p>{JOBS_UNAVAILABLE}</p>}
      {postedJobs && (postedJobs.length ? (
        <ul className="space-y-3">
          {postedJobs.map((job) => (
            <li key={job.id} className={`${jobPanel} flex flex-wrap items-center justify-between gap-4`}>
              <div>
                <h2 className="break-words font-heading text-2xl text-brand-green">{job.title}</h2>
                <p className="mt-1 text-sm text-brand-brown/75">
                  {job.closedAt ? "Closed" : "Open"} · {job._count.applications} {job._count.applications === 1 ? "application" : "applications"}
                </p>
              </div>
              <Link href={`/account/jobs/${job.id}`} className={jobBack}>Manage applicants →</Link>
            </li>
          ))}
        </ul>
      ) : <p>You haven’t posted a role yet.</p>)}
      {applications && (applications.length ? (
        <ul className="space-y-3">
          {applications.map(({ job, status }) => (
            <li key={job.id} className={`${jobPanel} flex flex-wrap items-center justify-between gap-4`}>
              <div>
                <h2 className="break-words font-heading text-2xl text-brand-green"><Link href={`/jobs/${job.id}`} className="hover:underline">{job.title}</Link></h2>
                <p className="mt-1 break-words text-sm text-brand-brown/75">{job.posterName} · {job.location}</p>
              </div>
              <p className={statusBadge}>{APPLICATION_STATUSES[status]}</p>
            </li>
          ))}
        </ul>
      ) : <p>You haven’t applied to a role yet. <Link href="/jobs" className={jobBack}>Browse creative jobs →</Link></p>)}
    </div>
  );
}
