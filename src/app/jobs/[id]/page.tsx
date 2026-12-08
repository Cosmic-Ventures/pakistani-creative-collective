import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import JobProfileField from "@/components/jobs/JobProfileField";
import { jobBack, jobButton, jobField, jobPanel } from "@/components/jobs/job-styles";
import { db } from "@/lib/db";
import { applyForJob } from "@/lib/job-actions";
import { APPLICATION_STATUSES, hasJobsAccess, JOB_TYPES, JOBS_UNAVAILABLE, jobsMigrationFallback, publicJobSelect } from "@/lib/jobs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Role Details" };

export default async function JobPage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  const session = await getSession();
  const member = Boolean(session && hasJobsAccess(session.role));
  const job = await db.jobPosting.findUnique({
    where: { id },
    select: {
      ...publicJobSelect,
      posterId: member,
      posterName: member,
    },
  }).catch(jobsMigrationFallback);
  if (job === undefined) return <p className="mx-auto max-w-4xl px-4 py-12">{JOBS_UNAVAILABLE}</p>;
  if (!job) notFound();

  const owner = Boolean(session && member && job.posterId === session.userId);
  const application = session && member && !owner ? await db.jobApplication.findUnique({
    where: { jobId_applicantId: { jobId: id, applicantId: session.userId } },
    select: { status: true },
  }).catch(jobsMigrationFallback) : null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-9 sm:px-6 sm:py-12">
      <Link href="/jobs" className={jobBack}>← All creative jobs</Link>
      <header className="mt-6 rounded-3xl bg-brand-green px-6 py-8 text-brand-cream sm:px-9">
        <p className="text-sm font-semibold text-brand-mint">{JOB_TYPES[job.type]}{job.closedAt && " · Closed"}</p>
        <h1 className="mt-2 break-words font-heading text-4xl sm:text-5xl">{job.title}</h1>
        <p className="mt-3 break-words text-brand-cream/90">{job.location}{job.compensation ? ` · ${job.compensation}` : ""}</p>
        <p className="mt-5 break-words text-sm text-brand-cream/85">
          {member ? `Posted by ${job.posterName}` : "Paid members can see who’s hiring"}
        </p>
      </header>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className={jobPanel}>
          <h2 className="font-heading text-2xl text-brand-green">About the role</h2>
          <p className="mt-4 whitespace-pre-wrap break-words leading-relaxed text-brand-brown/90">{job.description}</p>
        </section>
        <section className={`${jobPanel} self-start`}>
          <h2 className="font-heading text-2xl text-brand-green">{owner ? "Your posting" : "Apply for this role"}</h2>
          {owner ? (
            <Link href={`/account/jobs/${id}`} className={`mt-4 ${jobButton}`}>Manage applicants</Link>
          ) : application ? (
            <>
              <p className="mt-3 text-sm">Application submitted · {APPLICATION_STATUSES[application.status]}</p>
              <Link href="/account/jobs?tab=applied" className={`mt-4 ${jobButton}`}>View my applications</Link>
            </>
          ) : job.closedAt ? (
            <p className="mt-3 text-sm">This role is closed to applications.</p>
          ) : session && member ? (
            <JobForm action={applyForJob.bind(null, id)} submit="Send application" buttonClass={jobButton} className="mt-4 space-y-4">
              <JobProfileField userId={session.userId} accountName={session.name} applying />
              <label className="block space-y-1 text-sm font-semibold">
                <span>Additional notes <span className="font-normal">(optional)</span></span>
                <textarea name="notes" className={jobField} rows={4} maxLength={3000} placeholder="Share why you’re interested or describe relevant work." />
              </label>
              <label className="block space-y-1 text-sm font-semibold">
                <span>Resume <span className="font-normal">(optional PDF, up to 2 MB)</span></span>
                <input type="file" name="resume" accept=".pdf,application/pdf" className={`${jobField} text-sm file:mr-3 file:font-semibold file:text-brand-green`} />
              </label>
              <p className="text-xs text-brand-brown/75">Your notes and resume are shared with the hiring member.</p>
            </JobForm>
          ) : (
            <>
              <p className="mt-3 text-sm">Browse the listing for free. Subscribe to see who’s hiring, apply through PCC, and follow your application in My Jobs.</p>
              <Link href={session ? "/account?tab=subscribe" : "/subscribe"} className={`mt-4 ${jobButton}`}>See plans and pricing</Link>
              {!session && <Link href={`/auth/signin?next=%2Fjobs%2F${id}`} className={`mt-4 block ${jobBack}`}>Already a member? Sign in</Link>}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
