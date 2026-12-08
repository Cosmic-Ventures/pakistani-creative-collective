import type { JobApplicationStatus, JobType, UserRole } from "@prisma/client";
import { isMissingSchemaError } from "./db-availability";

export const JOB_TYPES = {
  FREELANCE: "Freelance",
  FULL_TIME: "Full-time",
  PART_TIME: "Part-time",
  INTERNSHIP: "Internship",
} satisfies Record<JobType, string>;

export const APPLICATION_STATUSES = {
  IN_REVIEW: "In review",
  INTERESTED: "Interested",
  PASSED: "Passed",
} satisfies Record<JobApplicationStatus, string>;

export const RESUME_MAX_BYTES = 2 * 1024 * 1024;
export const JOBS_UNAVAILABLE = "The jobs board is waiting for a database update.";

export function hasJobsAccess(role?: UserRole) {
  return role === "PAID" || role === "ADMIN";
}

export function jobsMigrationFallback(error: unknown): undefined {
  if (!isMissingSchemaError(error)) throw error;
}

export const jobProfileSelect = {
  status: true,
  firstName: true,
  lastName: true,
  slug: true,
  roles: true,
} as const;

export const publicJobSelect = {
  id: true,
  title: true,
  description: true,
  location: true,
  type: true,
  compensation: true,
  createdAt: true,
  closedAt: true,
} as const;
