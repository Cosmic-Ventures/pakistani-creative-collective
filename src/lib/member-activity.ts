import { createHmac } from "node:crypto";
import type { MemberActivity, UserRole } from "@prisma/client";
import { db } from "./db";
import { isMissingSchemaError } from "./db-availability";

export const metrics = ["logins", "directory", "profiles"] as const;
type Metric = typeof metrics[number];

export function startDay(days: number, now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1));
}

export async function recordActivity(id: string, role: UserRole, metric: Metric) {
  const secret = process.env.SESSION_SECRET;
  if (role === "ADMIN" || !secret) return;
  try {
    const member = createHmac("sha256", secret).update("activity:" + id).digest("hex");
    const day = startDay(1);
    await db.$transaction([
      db.memberActivity.upsert({
        where: { day_member: { day, member } },
        create: { day, member, [metric]: 1 },
        update: { [metric]: { increment: 1 } },
      }),
      db.memberActivity.deleteMany({ where: { day: { lt: startDay(30, day) } } }),
    ]);
  } catch (error) {
    // A reporting failure must never prevent a member from signing in.
    if (!isMissingSchemaError(error)) console.warn("Could not record member activity");
  }
}

export function summarize(rows: MemberActivity[]) {
  return metrics.map(metric => ({
    metric,
    people: new Set(rows.filter(r => r[metric] > 0).map(r => r.member)).size,
    total: rows.reduce((sum, row) => sum + row[metric], 0),
  }));
}

export async function activityReport(days: number) {
  try {
    return summarize(await db.memberActivity.findMany({
      where: { day: { gte: startDay(days) } },
    }));
  } catch (error) {
    if (isMissingSchemaError(error)) return null;
    throw error;
  }
}
