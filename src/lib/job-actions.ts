"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { getSession, requireAdmin } from "./session";
import { isMissingSchemaError } from "./db-availability";
import { APPLICATION_STATUSES, JOB_TYPES, JOBS_UNAVAILABLE, RESUME_MAX_BYTES, hasJobsAccess } from "./jobs";
import { CITY_NAME_MAX_LENGTH, JOB_COUNTRIES, JOB_WORK_ARRANGEMENTS } from "./job-locations";

export type JobActionState = { error: string } | { success: string } | null;

const paidOnly = { error: "A paid PCC membership is required." };

const postingSchema = z.object({
  title: z.string().trim().min(1, "Enter a role title.").max(100, "Use 100 characters or fewer for the role title."),
  description: z.string().trim().min(1, "Enter a role description.").max(4000, "Use 4,000 characters or fewer for the description."),
  countryCode: z.string().transform((code, context) => {
    const country = JOB_COUNTRIES.find((entry) => entry.code === code);
    if (country) return country.name;
    context.addIssue({ code: "custom", message: "Choose a country or territory." });
    return z.NEVER;
  }),
  city: z.string({ error: "Choose a city from the dropdown." }).trim()
    .min(1, "Choose a city from the dropdown.")
    .max(CITY_NAME_MAX_LENGTH, "Use 100 characters or fewer for the city."),
  workArrangement: z.enum(JOB_WORK_ARRANGEMENTS).default("On-site"),
  type: z.enum(Object.keys(JOB_TYPES) as (keyof typeof JOB_TYPES)[], { error: "Choose a role type." }),
  compensation: z.string().trim().max(120, "Use 120 characters or fewer for compensation."),
});

function jobError(error: unknown, operation: string) {
  if (isMissingSchemaError(error)) return { error: JOBS_UNAVAILABLE };
  console.error(`[jobs] ${operation} failed`, error);
  return { error: "We couldn’t save that. Please try again." };
}

async function memberName(userId: string, accountName: string | null | undefined, formData: FormData) {
  const profile = await db.creative.findUnique({
    where: { userId },
    select: { status: true, firstName: true, lastName: true },
  });
  const enteredName = formData.get("displayName");
  const name = profile?.status === "APPROVED"
    ? `${profile.firstName} ${profile.lastName}`.trim()
    : accountName?.trim() || (typeof enteredName === "string" ? enteredName.trim() : "");
  return name && name.length <= 120 ? name : null;
}

export async function createJob(_state: JobActionState, formData: FormData): Promise<JobActionState> {
  const session = await getSession();
  if (!session || !hasJobsAccess(session.role)) return paidOnly;

  const parsed = postingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { countryCode: country, city, workArrangement, ...details } = parsed.data;
  const location = `${city}, ${country}${workArrangement === "On-site" ? "" : ` · ${workArrangement}`}`;

  let id: string;
  try {
    const posterName = await memberName(session.userId, session.name, formData);
    if (!posterName) return { error: "Enter a display name of up to 120 characters." };
    const job = await db.jobPosting.create({
      data: {
        ...details,
        location,
        compensation: details.compensation || null,
        posterId: session.userId,
        posterName,
      },
      select: { id: true },
    });
    id = job.id;
  } catch (error) {
    return jobError(error, "posting");
  }
  revalidatePath("/jobs");
  redirect(`/jobs/${id}`);
}

type LockedJob = { posterId: string; closedAt: Date | null };

// Applying and closing take the same row lock. A close cannot miss a
// simultaneous application, and a submission cannot land after a close.
async function lockJob(tx: Prisma.TransactionClient, jobId: string) {
  const [job] = await tx.$queryRaw<LockedJob[]>`
    SELECT "posterId", "closedAt" FROM "JobPosting" WHERE "id" = ${jobId} FOR UPDATE
  `;
  return job;
}

export async function applyForJob(jobId: string, _state: JobActionState, formData: FormData): Promise<JobActionState> {
  const session = await getSession();
  if (!session || !hasJobsAccess(session.role)) return paidOnly;

  const notes = z.string().trim().max(3000).safeParse(formData.get("notes") ?? "");
  if (!notes.success) return { error: "Use 3,000 characters or fewer for your notes." };

  const upload = formData.get("resume");
  let resume: Uint8Array<ArrayBuffer> | undefined;
  if (upload instanceof File && upload.size > 0) {
    if (upload.size > RESUME_MAX_BYTES) return { error: "Choose a PDF of 2 MB or less." };
    const contents = await upload.arrayBuffer();
    if (!upload.name.toLowerCase().endsWith(".pdf") || new TextDecoder().decode(contents.slice(0, 5)) !== "%PDF-") {
      return { error: "Choose a valid PDF resume." };
    }
    resume = new Uint8Array(contents);
  } else if (typeof upload === "string" && upload) {
    return { error: "Choose a PDF of 2 MB or less." };
  }

  try {
    const applicantName = await memberName(session.userId, session.name, formData);
    if (!applicantName) return { error: "Enter a display name of up to 120 characters." };
    const result = await db.$transaction(async (tx) => {
      const job = await lockJob(tx, jobId);
      if (!job || job.closedAt) return { error: "This role is closed to applications." };
      if (job.posterId === session.userId) return { error: "You can’t apply to a role you posted." };
      const existing = await tx.jobApplication.findUnique({
        where: { jobId_applicantId: { jobId, applicantId: session.userId } },
        select: { id: true },
      });
      if (existing) return { error: "You’ve already applied to this role." };
      await tx.jobApplication.create({
        data: {
          jobId, applicantId: session.userId, applicantName, notes: notes.data || null,
          resume: resume ? { create: { contents: resume } } : undefined,
        },
        select: { id: true },
      });
      return { success: "Application submitted." };
    });
    if ("success" in result) revalidatePath(`/jobs/${jobId}`);
    return result;
  } catch (error) {
    return jobError(error, "applying");
  }
}

export async function reviewJobApplication(
  jobId: string,
  applicationId: string,
  _state: JobActionState,
  formData: FormData,
): Promise<JobActionState> {
  const session = await getSession();
  if (!session || !hasJobsAccess(session.role)) return paidOnly;

  const status = z.enum(Object.keys(APPLICATION_STATUSES) as (keyof typeof APPLICATION_STATUSES)[])
    .safeParse(formData.get("status"));
  if (!status.success) return { error: "Choose an application status." };

  try {
    const result = await db.jobApplication.updateMany({
      where: { id: applicationId, jobId, job: { posterId: session.userId } },
      data: { status: status.data, reviewedAt: new Date() },
    });
    if (!result.count) return { error: "This application isn’t available to your account." };
  } catch (error) {
    return jobError(error, "reviewing");
  }
  revalidatePath(`/account/jobs/${jobId}`);
  revalidatePath("/account/jobs");
  revalidatePath("/admin/jobs");
  revalidatePath("/admin/users/[id]", "page");
  return { success: "Status saved." };
}

export async function closeJob(jobId: string): Promise<JobActionState> {
  const session = await getSession();
  if (!session || !hasJobsAccess(session.role)) return paidOnly;

  try {
    const result = await db.$transaction(async (tx) => {
      const job = await lockJob(tx, jobId);
      if (!job || job.posterId !== session.userId) return { error: "This posting isn’t available to your account." };
      if (job.closedAt) return { success: "This role is already closed." };
      const unreviewed = await tx.jobApplication.count({ where: { jobId, reviewedAt: null } });
      if (unreviewed) return { error: "Set a status for every applicant before closing this role." };
      await tx.jobPosting.update({ where: { id: jobId }, data: { closedAt: new Date() }, select: { id: true } });
      return { success: "Role closed." };
    });
    if ("success" in result) {
      revalidatePath("/jobs");
      revalidatePath(`/jobs/${jobId}`);
      revalidatePath(`/account/jobs/${jobId}`);
    }
    return result;
  } catch (error) {
    return jobError(error, "closing");
  }
}

export async function setJobBookmark(jobId: string, _state: JobActionState, formData: FormData): Promise<JobActionState> {
  const { userId } = await requireAdmin();
  const bookmark = formData.get("bookmark");
  try {
    if (bookmark === "save") {
      const job = await db.jobPosting.findUnique({ where: { id: jobId }, select: { id: true } });
      if (!job) return { error: "This posting is no longer available." };
      await db.jobBookmark.createMany({ data: [{ userId, jobId }], skipDuplicates: true });
    } else if (bookmark === "remove") {
      await db.jobBookmark.deleteMany({ where: { userId, jobId } });
    } else {
      return { error: "Choose whether to bookmark this role." };
    }
  } catch (error) {
    return jobError(error, "bookmarking");
  }
  revalidatePath("/admin/jobs");
  return { success: bookmark === "save" ? "Job bookmarked." : "Bookmark removed." };
}
