import { beforeEach, expect, it, vi } from "vitest";
import { labels, stepIndex } from "@/lib/enrollment-progress";
import { discardEnrollmentDraft, saveEnrollmentDraft } from "@/lib/enroll-draft-actions";

const { session, draft, creative } = vi.hoisted(() => ({
  session: vi.fn(),
  draft: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  creative: { findUnique: vi.fn() },
}));
vi.mock("@/lib/session", () => ({ getSession: session }));
vi.mock("@/lib/db", () => ({ db: {
  enrollmentDraft: draft,
  $transaction: (run: (tx: unknown) => unknown) => run({
    $queryRaw: vi.fn(), creative, enrollmentDraft: draft,
  }),
} }));

const payload = { step: 2, locations: ["Lahore, Pakistan"], values: { firstName: "Test" } };
const updatedAt = new Date("2026-12-30T12:00:00Z");
beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue({ userId: "owner" });
  draft.findUnique.mockResolvedValue({ updatedAt });
});

it("saves all fields with a fresh revision time", async () => {
  const result = await saveEnrollmentDraft(payload, "owner", updatedAt.toISOString());
  expect(result.ok && result.savedAt > updatedAt.toISOString()).toBe(true);
  expect(draft.upsert).toHaveBeenCalledWith(expect.objectContaining({
    where: { userId: "owner" }, update: expect.objectContaining({ data: payload }),
    create: expect.objectContaining({ data: payload, userId: "owner" }),
  }));
});

it("never overwrites a newer draft or recreates one after submission", async () => {
  expect(await saveEnrollmentDraft(payload, "owner", null)).toMatchObject({ reason: "conflict" });
  creative.findUnique.mockResolvedValue({ id: "submitted" });
  expect(await saveEnrollmentDraft(payload, "owner", updatedAt.toISOString())).toMatchObject({ reason: "conflict" });
  expect(draft.upsert).not.toHaveBeenCalled();
});

it("protects against account switches and session expiry", async () => {
  for (const identity of [null, { userId: "different" }]) {
    session.mockResolvedValue(identity);
    expect(await saveEnrollmentDraft(payload, "owner", null)).toMatchObject({ reason: "session" });
    expect(await discardEnrollmentDraft("owner", updatedAt.toISOString())).toBe(false);
  }
  expect(draft.deleteMany).not.toHaveBeenCalled();
  expect(draft.upsert).not.toHaveBeenCalled();
});

it("only discards the exact version shown to the signed-in applicant", async () => {
  draft.deleteMany.mockResolvedValue({ count: 0 });
  expect(await discardEnrollmentDraft("owner", updatedAt.toISOString())).toBe(false);
  expect(draft.deleteMany).toHaveBeenCalledWith({ where: { userId: "owner", user: { creative: null }, updatedAt } });
});

it("restricts admin diagnostics to known steps and field labels", () => {
  expect(labels(["bio", "bio", "arbitrary private text", "__proto__", "email"])).toBe("Bio, Email");
  expect(stepIndex(4)).toBe(4);
  expect(stepIndex(5)).toBeNull();
  expect(stepIndex("0")).toBeNull();
});

it("preserves the admin's revision request across autosaves and rejects older rounds", async () => {
  const revisionOf = "listing:" + updatedAt.toISOString();
  creative.findUnique.mockResolvedValue({ id: "listing", updatedAt, status: "FLAGGED" });
  draft.findUnique.mockResolvedValue({ updatedAt, data: { revisionOf, reviewNote: "Add your reel" } });
  const version = updatedAt.toISOString();
  expect(await saveEnrollmentDraft({ ...payload, revisionOf: "old" }, "owner", version))
    .toMatchObject({ reason: "conflict" });
  expect(await saveEnrollmentDraft({ ...payload, revisionOf, reviewNote: "changed" }, "owner", version))
    .toMatchObject({ ok: true });
  expect(draft.upsert).toHaveBeenCalledTimes(1);
  expect(draft.upsert.mock.calls[0][0].update.data.reviewNote).toBe("Add your reel");
});
