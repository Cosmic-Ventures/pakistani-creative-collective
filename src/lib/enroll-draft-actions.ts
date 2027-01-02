"use server";

import type { Prisma } from "@prisma/client";
import { revisionOf } from "./application-revision";
import { db } from "./db";
import { getSession } from "./session";

export type EnrollDraft = { savedAt: string; data: Record<string, unknown> };
export type SaveDraftResult = { ok: true; savedAt: string } |
  { ok: false; reason: "session" | "conflict" | "save" };

export async function saveEnrollmentDraft(
  data: Record<string, unknown>, owner: string, expected: string | null, uncertainRevision = ""
): Promise<SaveDraftResult> {
  const session = await getSession();
  if (!session || session.userId !== owner) return { ok: false, reason: "session" };
  const userId = session.userId;
  const payload = { ...data };
  delete payload.reviewNote;
  try {
    return await db.$transaction(async (tx): Promise<SaveDraftResult> => {
      // Serialize against listing creation (which references the same user).
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
      const creative = await tx.creative.findUnique({
        where: { userId }, select: { id: true, updatedAt: true, status: true },
      });
      if ((creative && (creative.status !== "FLAGGED" || revisionOf(creative) !== data.revisionOf)) ||
          (!creative && data.revisionOf)) {
        return { ok: false, reason: "conflict" };
      }
      const current = await tx.enrollmentDraft.findUnique({
        where: { userId }, select: { updatedAt: true, data: !!creative },
      });
      const previous = current?.data as Prisma.JsonObject | undefined;
      if (creative && previous?.revisionOf === data.revisionOf && previous?.reviewNote) {
        payload.reviewNote = previous.reviewNote;
      }
      if ((current?.updatedAt.toISOString() ?? null) !== expected) {
        const ownRetry = current && uncertainRevision && await tx.enrollmentDraft.findFirst({
          where: { userId, data: { path: ["revision"], equals: uncertainRevision } },
          select: { id: true },
        });
        if (!ownRetry) return { ok: false, reason: "conflict" };
      }
      const updatedAt = new Date(Math.max(Date.now(), (current?.updatedAt.getTime() ?? 0) + 1));
      const answers = payload as Prisma.InputJsonValue;
      await tx.enrollmentDraft.upsert({
        where: { userId }, create: { userId, data: answers, updatedAt },
        update: { data: answers, updatedAt }, select: { id: true },
      });
      return { ok: true, savedAt: updatedAt.toISOString() };
    });
  } catch {
    console.warn("[enroll] draft save failed");
    return { ok: false, reason: "save" };
  }
}

export async function loadEnrollmentDraft(): Promise<EnrollDraft | null> {
  const session = await getSession();
  if (!session) return null;
  const draft = await db.enrollmentDraft.findUnique({ where: { userId: session.userId } });
  return draft && { savedAt: draft.updatedAt.toISOString(), data: draft.data as Record<string, unknown> };
}

export async function discardEnrollmentDraft(owner: string, expected: string) {
  const session = await getSession();
  if (!session || session.userId !== owner || !expected) return false;
  const result = await db.enrollmentDraft.deleteMany({
    where: { userId: owner, user: { creative: null }, updatedAt: new Date(expected) },
  });
  return result.count === 1;
}
