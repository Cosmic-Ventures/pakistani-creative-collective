import { db } from "@/lib/db";
import { getSession } from "@/lib/session";
import { hasJobsAccess, jobsMigrationFallback } from "@/lib/jobs";

export async function GET(_request: Request, context: RouteContext<"/api/jobs/applications/[id]/resume">) {
  const session = await getSession();
  const headers = { "Cache-Control": "private, no-store" };
  if (!session || !hasJobsAccess(session.role)) return new Response(null, { status: 404, headers });

  const { id } = await context.params;
  const application = await db.jobApplication.findFirst({
    where: {
      id,
      OR: [{ applicantId: session.userId }, { job: { posterId: session.userId } }],
    },
    select: { resume: { select: { contents: true } } },
  }).catch(jobsMigrationFallback);
  if (!application?.resume) return new Response(null, { status: 404, headers });

  return new Response(application.resume.contents, {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="resume.pdf"',
      "X-Content-Type-Options": "nosniff",
    },
  });
}
