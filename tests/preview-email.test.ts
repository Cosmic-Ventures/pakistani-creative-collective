import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";

const { db, sendMassEmail } = vi.hoisted(() => ({
  db: {
    scheduledEmail: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
    user: { findMany: vi.fn() },
  },
  sendMassEmail: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/email", () => ({ sendMassEmail }));

import { PREVIEW_EMAIL_SEGMENT } from "@/lib/mass-email-constants";
import { runDueScheduledEmails } from "@/lib/scheduled-emails";
import { TRIAL_STARTS_AT } from "@/lib/trial-access";

describe("private preview announcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PUBLIC_LAUNCH", "false");
    vi.stubEnv("PRIVATE_PREVIEW_DISABLED", "false");
    db.scheduledEmail.findMany.mockResolvedValue([{
      id: "launch", segmentId: PREVIEW_EMAIL_SEGMENT,
      subject: "Preview", preheader: "", body: "Join the preview",
    }]);
    db.scheduledEmail.updateMany.mockResolvedValue({ count: 1 });
    db.scheduledEmail.update.mockResolvedValue({});
    db.user.findMany.mockResolvedValue([{ id: "member", email: "member@pcc.test", name: "Test Member" }]);
    sendMassEmail.mockResolvedValue({ sent: 1 });
  });

  afterEach(() => vi.unstubAllEnvs());

  it("waits for the preview to be open before claiming a due email", async () => {
    await runDueScheduledEmails(new Date(TRIAL_STARTS_AT.getTime() - 1));
    vi.stubEnv("PRIVATE_PREVIEW_DISABLED", "true");
    await runDueScheduledEmails(TRIAL_STARTS_AT);
    vi.stubEnv("PRIVATE_PREVIEW_DISABLED", "false");
    vi.stubEnv("PUBLIC_LAUNCH", "true");
    await runDueScheduledEmails(TRIAL_STARTS_AT);
    expect(db.scheduledEmail.updateMany).not.toHaveBeenCalled();
    expect(sendMassEmail).not.toHaveBeenCalled();
  });

  it("uses only the login addresses linked to approved profiles at send time", async () => {
    await expect(runDueScheduledEmails(TRIAL_STARTS_AT)).resolves.toEqual([{ id: "launch", sent: 1 }]);
    expect(db.user.findMany).toHaveBeenCalledWith({
      where: { creative: { status: "APPROVED" } },
      select: { id: true, email: true, name: true },
    });
    expect(sendMassEmail).toHaveBeenCalledWith(
      [expect.objectContaining({ id: "user:member", email: "member@pcc.test", firstName: "Test" })],
      { subject: "Preview", preheader: "", body: "Join the preview" },
    );
  });
});
