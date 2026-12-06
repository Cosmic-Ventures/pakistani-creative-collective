import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import { jobBack, jobButton, jobField, jobPanel, jobSecondary } from "@/components/jobs/job-styles";
import { db } from "@/lib/db";
import { closeJob, reviewJobApplication } from "@/lib/job-actions";
import { APPLICATION_STATUSES, hasJobsAccess, jobProfileSelect, JOBS_UNAVAILABLE, jobsMigrationFallback } from "@/lib/jobs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Manage Job Applicants" };

export default async function JobApplicantsPage({ params }: PageProps<"/account/jobs/[id]">) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect(`/auth/signin?next=%2Faccount%2Fjobs%2F${id}`);
  if (!hasJobsAccess(session.role)) redirect("/account?tab=subscribe");

  const job = await db.jobPosting.findFirst({
    where: { id, posterId: session.userId },
    select: {
      title: true,
      closedAt: true,
      applications: {
        orderBy: [{ reviewedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
        select: {
          id: true, applicantName: true, notes: true, status: true, reviewedAt: true,
          applicant: { select: { creative: { select: jobProfileSelect } } },
          resume: { select: { applicationId: true } },
        },
      },
    },
  }).catch(jobsMigrationFallback);
  if (job === undefined) return <p className="mx-auto max-w-5xl px-4 py-12">{JOBS_UNAVAILABLE}</p>;
  if (!job) notFound();

  const unreviewed = job.applications.filter((application) => !application.reviewedAt).length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <Link href="/account/jobs" className={jobBack}>← My jobs</Link>
      <header className="mt-5 rounded-3xl bg-brand-green p-6 text-brand-cream sm:p-8">
        <p className="text-sm font-semibold text-brand-mint">{job.closedAt ? "Closed role" : "Open role"}</p>
        <h1 className="mt-2 break-words font-heading text-4xl">{job.title}</h1>
        <Link href={`/jobs/${id}`} className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">View posting</Link>
      </header>
      <div className="mb-5 mt-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-heading text-3xl text-brand-green">Applicants <span className="font-body text-xl">({job.applications.length})</span></h2>
          {!job.closedAt && <p className="mt-2 text-sm text-brand-brown/80">
            {unreviewed ? `${unreviewed} ${unreviewed === 1 ? "application needs" : "applications need"} a status before you can close this role.` : "You can close this role when you’re done accepting applications."}
          </p>}
        </div>
        {!job.closedAt && <JobForm action={closeJob.bind(null, id)} submit="Close role" buttonClass={jobSecondary} disabled={unreviewed > 0} />}
      </div>
      {job.applications.length === 0 ? <p className={jobPanel}>No applications yet.</p> : (
        <ul className="space-y-4">
          {job.applications.map((application) => {
            const profile = application.applicant.creative;
            const approved = profile?.status === "APPROVED" ? profile : null;
            return (
              <li key={application.id} className={`${jobPanel} grid gap-5 md:grid-cols-[minmax(0,1fr)_14rem]`}>
                <div>
                  <h3 className="break-words font-heading text-2xl text-brand-green">{application.applicantName}</h3>
                  {approved && approved.roles.length > 0 && <p className="mt-1 break-words text-sm text-brand-brown/75">{approved.roles.join(" · ")}</p>}
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                    {approved && <Link href={`/directory/${approved.slug}`} className={`${jobBack} underline underline-offset-4`}>View PCC profile</Link>}
                    {application.resume && <a href={`/api/jobs/applications/${application.id}/resume`} className={`${jobBack} underline underline-offset-4`}>Download resume (PDF)</a>}
                  </div>
                  {application.notes && (
                    <div className="mt-4 rounded-xl bg-brand-green/5 px-4 py-3 text-sm">
                      <p className="font-semibold text-brand-green">Additional notes</p>
                      <p className="mt-1 whitespace-pre-wrap break-words">{application.notes}</p>
                    </div>
                  )}
                </div>
                <JobForm action={reviewJobApplication.bind(null, id, application.id)} submit="Save status" buttonClass={jobButton} className="space-y-3">
                  <label className="block space-y-1 text-sm font-semibold">
                    <span>Status for {application.applicantName}</span>
                    <select name="status" key={application.status} className={jobField} defaultValue={application.reviewedAt ? application.status : ""} required>
                      {!application.reviewedAt && <option value="" disabled>Choose a status</option>}
                      {Object.entries(APPLICATION_STATUSES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                </JobForm>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
