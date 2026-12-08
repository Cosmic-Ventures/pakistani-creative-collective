import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import JobLocationFields from "@/components/jobs/JobLocationFields";
import JobProfileField from "@/components/jobs/JobProfileField";
import { jobBack, jobButton, jobField, jobPanel } from "@/components/jobs/job-styles";
import { createJob } from "@/lib/job-actions";
import { JOB_COUNTRIES } from "@/lib/job-locations";
import { hasJobsAccess, JOB_TYPES } from "@/lib/jobs";
import { gateEnabled } from "@/lib/site-gate";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Post a Role" };

export default async function NewJobPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signin?next=%2Fjobs%2Fnew");
  if (!hasJobsAccess(session.role)) redirect("/account?tab=subscribe");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-12">
      <Link href="/jobs" className={jobBack}>← All creative jobs</Link>
      <h1 className="mb-2 mt-5 font-heading text-4xl text-brand-green">Post a role</h1>
      <p className="mb-6 text-brand-brown/80">{gateEnabled()
          ? "Preview members can see your listing and apply through PCC. The listing becomes public at launch."
          : "Your listing is public. Paid members can see your name and apply through PCC."}</p>
      <JobForm action={createJob} submit="Publish role" buttonClass={jobButton} className={`${jobPanel} space-y-5`}>
        <JobProfileField userId={session.userId} accountName={session.name} />
        <label className="block space-y-1 text-sm font-semibold">
          <span>Role title</span>
          <input className={jobField} name="title" required maxLength={100} />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block space-y-1 text-sm font-semibold">
            <span>Role type</span>
            <select className={jobField} name="type" required defaultValue="">
              <option value="" disabled>Choose a type</option>
              {Object.entries(JOB_TYPES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm font-semibold">
            <span>Compensation <span className="font-normal">(optional)</span></span>
            <input className={jobField} name="compensation" maxLength={120} placeholder="Include the currency and rate or range" />
          </label>
        </div>
        <JobLocationFields countries={JOB_COUNTRIES} />
        <label className="block space-y-1 text-sm font-semibold">
          <span>Role description</span>
          <textarea className={jobField} name="description" rows={6} required maxLength={4000} />
          <span className="block font-normal text-brand-brown/75">Describe the work and what you’re looking for. Keep names and contact details out of the public description.</span>
        </label>
        <p className="rounded-xl bg-brand-green/5 px-4 py-3 text-sm text-brand-green">You’ll need to set a status for every applicant before closing this role.</p>
      </JobForm>
    </div>
  );
}
