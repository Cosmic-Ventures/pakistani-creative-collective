import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { jobPanel } from "@/components/jobs/job-styles";
import { db } from "@/lib/db";
import { hasJobsAccess, JOB_TYPES, JOBS_UNAVAILABLE, jobsMigrationFallback } from "@/lib/jobs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Creative Jobs" };
export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const session = await getSession();
  const member = hasJobsAccess(session?.role);
  const jobs = await db.jobPosting.findMany({
    where: { closedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true, title: true, location: true, type: true, compensation: true,
      posterName: member,
    },
  }).catch(jobsMigrationFallback);

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:space-y-8 sm:px-6 sm:py-12">
      <header className="relative isolate overflow-hidden rounded-3xl bg-brand-green px-6 py-7 text-brand-cream sm:px-8 sm:py-9">
        <Image src="/brand/hero-bg.png" alt="" fill loading="eager" sizes="(min-width: 1152px) 1104px, 100vw"
          className="-z-20 object-cover opacity-70" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-green via-brand-green/75 to-brand-green/30" />
        <Image src="/brand/vector-cameraman.png" alt="" width={180} height={180}
          className="absolute bottom-4 right-8 hidden h-40 w-40 object-contain object-bottom opacity-90 lg:block" />
        <div className="relative max-w-2xl">
          <h1 className="font-heading text-4xl sm:text-5xl">Creative jobs</h1>
          <p className="mt-2 text-base text-brand-cream/90">
            Browse film, music and media roles shared by the PCC community.
          </p>
          {member && jobs ? (
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
              <Link href="/jobs/new" className="rounded-full bg-brand-mint px-4 py-2 text-brand-green hover:bg-brand-cream">Post a role</Link>
              <Link href="/account/jobs" className="rounded-full border border-brand-cream/40 px-4 py-2 hover:bg-brand-cream/10">My jobs dashboard</Link>
            </div>
          ) : jobs && (
            <p className="mt-3 text-sm text-brand-cream/90">
              Browsing is free. With paid membership you can see who’s hiring, apply for roles, and post your own.{" "}
              <Link href={session ? "/account?tab=subscribe" : "/subscribe"}
                className="inline-block font-semibold text-brand-cream underline underline-offset-4">Compare membership plans</Link>
            </p>
          )}
        </div>
      </header>

      <section aria-labelledby="open-roles">
        <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-brand-green/15 pb-3">
          <h2 id="open-roles" className="font-heading text-3xl text-brand-green">Open roles</h2>
          {jobs && <p className="text-sm text-brand-brown/75">{jobs.length} {jobs.length === 1 ? "opening" : "openings"}</p>}
        </div>
        {!jobs ? <p>{JOBS_UNAVAILABLE}</p> : jobs.length === 0 ? (
          <p className={jobPanel}>There are no open roles right now. Check back for new opportunities.</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <li key={job.id} className="min-w-0">
                <Link href={`/jobs/${job.id}`} className={`${jobPanel} group flex h-full flex-col gap-3 transition-colors hover:border-brand-green/55`}>
                  <span className="w-fit rounded-full bg-brand-mint/65 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-green">{JOB_TYPES[job.type]}</span>
                  <div className="grow">
                    <h3 className="break-words font-heading text-2xl leading-tight text-brand-green group-hover:underline">{job.title}</h3>
                    <p className="mt-1.5 break-words text-sm text-brand-brown/80">{job.location}{job.compensation ? ` · ${job.compensation}` : ""}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-brand-green/12 pt-3 text-sm text-brand-green">
                    <span className="break-words">{member ? `Posted by ${job.posterName}` : "View role"}</span>
                    <span aria-hidden="true">↗</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
