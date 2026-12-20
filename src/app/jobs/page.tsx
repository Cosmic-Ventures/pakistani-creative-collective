import type { Metadata } from "next";
import { Suspense } from "react";
import HireTalentCarousel, { type HireProfile } from "@/components/HireTalentCarousel";
import Image from "next/image";
import Link from "@/components/NavLink";
import { jobPanel } from "@/components/jobs/job-styles";
import { db } from "@/lib/db";
import { hasJobsAccess, JOB_TYPES, JOBS_UNAVAILABLE, jobsMigrationFallback } from "@/lib/jobs";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Jobs" };
export const dynamic = "force-dynamic";

async function FeaturedCreatives() {
  // Headshots are inline data URLs. Rotate a small sample so the board never
  // needs to download the entire directory to show collaborators.
  const profiles = await db.$queryRaw<HireProfile[]>`
    SELECT slug, "firstName", "lastName", headshot, roles
    FROM "Creative"
    WHERE status = 'APPROVED'
    ORDER BY random()
    LIMIT 12
  `;
  return <HireTalentCarousel profiles={profiles} />;
}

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
          <h1 className="font-heading text-4xl sm:text-5xl">Jobs</h1>
          <p className="mt-2 max-w-xl leading-relaxed text-brand-cream/90">
            {member
              ? "Apply for creative roles, post an opening, or find Pakistani creatives to work with on your next project."
              : "Browse open roles and meet Pakistani creatives for your next project."}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-sm font-semibold">
            <Link href="/request" className="rounded-full bg-brand-cream px-3 py-3 sm:px-4 text-brand-green hover:bg-brand-mint">Hire Talent</Link>
            {member && jobs && (
              <>
                <Link href="/jobs/new" className="rounded-full bg-brand-mint px-3 py-3 sm:px-4 text-brand-green hover:bg-brand-cream">Post a Role</Link>
                <Link href="/account/jobs" className="rounded-full border border-brand-cream/40 px-3 py-3 sm:px-4 hover:bg-brand-cream/10">My Jobs</Link>
              </>
            )}
          </div>
          {!member && jobs && (
            <p className="mt-3 text-sm text-brand-cream/90">
              Paid members can see who’s hiring, apply and post roles.{" "}
              <Link href={session ? "/account?tab=subscribe" : "/subscribe"}
                className="inline-block font-semibold text-brand-cream underline underline-offset-4">Explore membership</Link>
            </p>
          )}
        </div>
      </header>

      <section aria-labelledby="open-roles">
        <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-brand-green/15 pb-3">
          <h2 id="open-roles" className="font-heading text-3xl text-brand-green">Open roles{jobs?.length ? ` (${jobs.length})` : null}</h2>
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

      <Suspense fallback={null}>
        <FeaturedCreatives />
      </Suspense>
    </div>
  );
}
