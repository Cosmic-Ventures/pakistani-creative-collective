import Link from "next/link";
import { redirect } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import { db } from "@/lib/db";
import { setJobBookmark } from "@/lib/job-actions";
import { APPLICATION_STATUSES, JOBS_UNAVAILABLE, jobsMigrationFallback } from "@/lib/jobs";
import { getSession } from "@/lib/session";

const TABS = [
  { id: "postings", label: "All postings" },
  { id: "bookmarks", label: "Bookmarked" },
  { id: "applied", label: "Applied" },
] as const;

export default async function AdminJobsPage({ searchParams }: PageProps<"/admin/jobs">) {
  const session = await getSession();
  if (!session) redirect("/auth/signin?next=%2Fadmin%2Fjobs");
  if (session.role !== "ADMIN") redirect("/directory");
  const { userId } = session;
  const { tab: rawTab } = await searchParams;
  const tab = TABS.find(({ id }) => rawTab === id)?.id ?? "postings";
  const jobs = tab !== "applied" ? await db.jobPosting.findMany({
    where: tab === "bookmarks" ? { bookmarks: { some: { userId } } } : undefined,
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true, posterName: true, closedAt: true,
      bookmarks: { where: { userId }, select: { jobId: true } },
      _count: { select: { applications: true } },
    },
  }).catch(jobsMigrationFallback) : null;
  const applications = tab === "applied" ? await db.jobApplication.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true, applicantName: true, applicantId: true, status: true, reviewedAt: true,
      job: { select: { id: true, title: true, posterName: true } },
    },
  }).catch(jobsMigrationFallback) : null;

  return (
    <div>
      <h2 className="text-2xl font-bold text-white">Jobs</h2>
      <nav aria-label="Admin jobs sections" className="my-5 flex flex-wrap gap-2">
        {TABS.map(({ id, label }) => (
          <Link key={id} href={id === "postings" ? "/admin/jobs" : `/admin/jobs?tab=${id}`}
            aria-current={tab === id ? "page" : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${tab === id ? "bg-brand-mint text-brand-green" : "bg-stone-800 text-stone-200 hover:bg-stone-700"}`}>
            {label}
          </Link>
        ))}
      </nav>
      {(jobs === undefined || applications === undefined) && <p>{JOBS_UNAVAILABLE}</p>}
      {jobs && (jobs.length ? (
        <ul className="space-y-3">
          {jobs.map((job) => {
            const saved = job.bookmarks.length > 0;
            return (
              <li key={job.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-700 bg-stone-900 p-4">
                <div className="min-w-0">
                  <h3 className="break-words font-semibold"><Link href={`/jobs/${job.id}`} className="hover:underline">{job.title}</Link></h3>
                  <p className="mt-1 break-words text-sm text-stone-300">
                    {job.posterName} · {job.closedAt ? "Closed" : "Open"} · {job._count.applications} {job._count.applications === 1 ? "application" : "applications"}
                  </p>
                </div>
                <JobForm action={setJobBookmark.bind(null, job.id)} submit={saved ? "Remove bookmark" : "Bookmark job"} dark
                  buttonClass="rounded-lg border border-stone-600 px-3 py-2 text-sm font-semibold text-brand-mint hover:bg-stone-800">
                  <input type="hidden" name="bookmark" value={saved ? "remove" : "save"} />
                </JobForm>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-stone-300">{tab === "bookmarks" ? "You haven’t bookmarked any jobs." : "No roles have been posted yet."}</p>)}
      {applications && (applications.length ? (
        <div className="overflow-x-auto rounded-xl border border-stone-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-800 text-stone-200">
              <tr><th scope="col" className="p-3">Applicant</th><th scope="col" className="p-3">Role</th><th scope="col" className="p-3">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-stone-700 bg-stone-900">
              {applications.map((application) => (
                <tr key={application.id}>
                  <td className="p-3"><Link href={`/admin/users/${application.applicantId}`} className="text-brand-mint hover:underline">{application.applicantName}</Link></td>
                  <td className="p-3">
                    <Link href={`/jobs/${application.job.id}`} className="hover:underline">{application.job.title}</Link>
                    <p className="mt-0.5 text-xs text-stone-400">{application.job.posterName}</p>
                  </td>
                  <td className="p-3">
                    <p className="font-semibold">{APPLICATION_STATUSES[application.status]}</p>
                    {!application.reviewedAt && <p className="mt-0.5 text-xs text-stone-400">Awaiting review by the hiring member</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-stone-300">No job applications yet.</p>)}
    </div>
  );
}
