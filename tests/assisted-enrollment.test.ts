import { beforeEach, expect, it, vi } from "vitest";
import { submitDraftAsAdmin } from "@/lib/enroll-action";

const { db, requireAdmin, mail, redirect } = vi.hoisted(() => ({
  db: {
    enrollmentDraft: { findUnique: vi.fn(), deleteMany: vi.fn() },
    creative: { findUnique: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
    securityEvent: { create: vi.fn() }, $transaction: vi.fn(), $queryRaw: vi.fn(),
  },
  requireAdmin: vi.fn(), mail: vi.fn(), redirect: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/session", () => ({ requireAdmin }));
vi.mock("@/lib/email", () => ({ sendEnrollmentNotification: mail }));
vi.mock("next/navigation", () => ({ redirect }));

const email = "test@example.org";
const updatedAt = new Date();
function request() {
  const form = new FormData();
  form.set("id", "draft");
  form.set("confirmed", "on");
  form.set("version", updatedAt.toISOString());
  form.set("consentPromo", "on");
  form.set("userId", "tampered");
  return form;
}
function draft() {
  return { userId: "applicant", updatedAt, user: { email }, data: {
    values: { email, firstName: "Test", lastName: "Applicant", headshotLink: "headshot",
      bio: "Independent film. ".repeat(10), experienceLevel: "Emerging", consentPromo: "on" },
    roles: ["Writer"], mediums: ["Film"], consents: Array(6).fill(true),
    promoConsent: false, locations: ["Lahore, Pakistan"], missing: [],
  } };
}
beforeEach(() => {
  vi.resetAllMocks();
  requireAdmin.mockResolvedValue({ userId: "admin" });
  db.enrollmentDraft.findUnique.mockResolvedValue(draft());
  db.enrollmentDraft.deleteMany.mockResolvedValue({ count: 1 });
  db.creative.findMany.mockResolvedValue([]);
  db.creative.create.mockResolvedValue({ id: "application" });
  db.$transaction.mockImplementation((run: (tx: typeof db) => unknown) => run(db));
  mail.mockResolvedValue(undefined);
});

it("requires an authenticated admin and explicit confirmation before reading a draft", async () => {
  requireAdmin.mockRejectedValueOnce(new Error("Not authorized"));
  await expect(submitDraftAsAdmin("", request())).rejects.toThrow("Not authorized");
  expect(await submitDraftAsAdmin("", new FormData())).toMatch(/confirm/i);
  expect(db.enrollmentDraft.findUnique).not.toHaveBeenCalled();
});

it("rejects missing consent and mismatched email even if the checklist claims completion", async () => {
  const saved = draft();
  saved.data.consents[5] = false;
  db.enrollmentDraft.findUnique.mockResolvedValue(saved);
  expect(await submitDraftAsAdmin("", request())).toMatch(/consents/);
  saved.data.consents[5] = true;
  saved.data.values.email = "other@example.org";
  expect(await submitDraftAsAdmin("", request())).toMatch(/email/);
  expect(db.$transaction).not.toHaveBeenCalled();
});

it("rejects duplicates and concurrent edits without creating or emailing", async () => {
  db.creative.findFirst.mockResolvedValueOnce({ id: "existing" });
  expect(await submitDraftAsAdmin("", request())).toMatch(/existing/);
  expect(db.enrollmentDraft.deleteMany).not.toHaveBeenCalled();
  db.enrollmentDraft.deleteMany.mockResolvedValueOnce({ count: 0 });
  expect(await submitDraftAsAdmin("", request())).toMatch(/changed/);
  expect(db.creative.create).not.toHaveBeenCalled();
  expect(mail).not.toHaveBeenCalled();
});

it("uses the stored owner and consent, records the admin and directs them to pending review", async () => {
  await submitDraftAsAdmin("", request());
  expect(db.creative.create.mock.calls[0][0].data).toMatchObject({
    userId: "applicant", status: "PENDING", promoConsent: false, email,
    locationEntries: { create: [{ value: "Lahore, Pakistan", position: 0 }] },
  });
  expect(db.securityEvent.create.mock.calls[0][0].data).toMatchObject({ actor: "admin", target: "application" });
  expect(mail).toHaveBeenCalledTimes(1);
  expect(redirect).toHaveBeenCalledWith("/admin/applications/application");
});
