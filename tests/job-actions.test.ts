import { beforeEach, describe, expect, it, vi } from "vitest";

const { session, requireAdmin, db, tx } = vi.hoisted(() => ({
  session: vi.fn(),
  requireAdmin: vi.fn(),
  db: {
    $transaction: vi.fn(),
    creative: { findUnique: vi.fn() },
    jobPosting: { create: vi.fn(), findUnique: vi.fn() },
    jobApplication: { updateMany: vi.fn(), findFirst: vi.fn() },
    jobBookmark: { createMany: vi.fn() },
  },
  tx: {
    $queryRaw: vi.fn(),
    jobApplication: { count: vi.fn(), create: vi.fn(), findUnique: vi.fn() },
    jobPosting: { update: vi.fn() },
  },
}));

vi.mock("@/lib/db", () => ({ db }));
vi.mock("@/lib/session", () => ({ getSession: session, requireAdmin }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { GET as downloadResume } from "@/app/api/jobs/applications/[id]/resume/route";
import { applyForJob, closeJob, createJob, reviewJobApplication, setJobBookmark } from "@/lib/job-actions";

const member = { userId: "member", role: "PAID", name: "PCC Member" };

beforeEach(() => {
  vi.resetAllMocks();
  session.mockResolvedValue(member);
  db.creative.findUnique.mockResolvedValue(null);
  db.$transaction.mockImplementation(async (run) => run(tx));
  tx.$queryRaw.mockResolvedValue([{ posterId: "poster", closedAt: null }]);
  tx.jobApplication.findUnique.mockResolvedValue(null);
});

describe("job actions", () => {
  it.each([null, { ...member, role: "UNPAID" }])("rejects posting and applying without paid access", async (actor) => {
    session.mockResolvedValue(actor);
    const data = new FormData();
    await expect(createJob(null, data)).resolves.toHaveProperty("error");
    await expect(applyForJob("role", null, data)).resolves.toHaveProperty("error");
    expect(db.jobPosting.create).not.toHaveBeenCalled();
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  function posting(fields: Record<string, string>) {
    const data = new FormData();
    for (const [key, value] of Object.entries({
      title: "Sound designer", description: "Design sound for a short film.",
      compensation: "", type: "FREELANCE", ...fields,
    })) data.set(key, value);
    return data;
  }

  it.each([
    [{ countryCode: "BR", city: "São Paulo", workArrangement: "Hybrid" }, "São Paulo, Brazil · Hybrid"],
    [{ countryCode: "PK", city: "Karachi" }, "Karachi, Pakistan"],
    [{ countryCode: "CA", city: "Toronto", workArrangement: "Remote" }, "Toronto, Canada · Remote"],
    [{ countryCode: "NZ", city: "A small town" }, "A small town, New Zealand"],
  ] as [Record<string, string>, string][])("saves the job location from the dropdowns", async (fields, location) => {
    db.jobPosting.create.mockResolvedValue({ id: "job" });
    await createJob(null, posting(fields));
    expect(db.jobPosting.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ location }),
    }));
  });

  it.each(["On-site", "Hybrid", "Remote"])("requires a selected city for a %s job", async (workArrangement) => {
    await expect(createJob(null, posting({ countryCode: "PK", city: "", workArrangement })))
      .resolves.toHaveProperty("error", expect.stringContaining("Choose a city"));
    expect(db.jobPosting.create).not.toHaveBeenCalled();
  });

  it("accepts an application without a directory listing or resume", async () => {
    // Browser multipart submissions can represent an empty file field as a named, zero-byte file.
    const data = new FormData();
    data.set("resume", new File([], "blob"));
    await expect(applyForJob("role", null, data)).resolves.toHaveProperty("success");
    expect(tx.jobApplication.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ applicantId: member.userId, applicantName: member.name, resume: undefined }),
    }));
  });

  it("rejects a non-PDF even if its file name and type claim it is a PDF", async () => {
    const data = new FormData();
    data.set("resume", new File(["not a PDF"], "resume.pdf", { type: "application/pdf" }));
    await expect(applyForJob("role", null, data)).resolves.toHaveProperty("error", expect.stringContaining("valid PDF"));
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("rejects an oversized PDF before writing", async () => {
    const data = new FormData();
    data.set("resume", new File(["%PDF-", new Uint8Array(2 * 1024 * 1024)], "resume.pdf"));
    await expect(applyForJob("role", null, data)).resolves.toHaveProperty("error", expect.stringContaining("2 MB"));
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it.each(["duplicate", "closed", "own"])("rejects a %s application inside the transaction", async (scenario) => {
    tx.$queryRaw.mockResolvedValue([{
      posterId: scenario === "own" ? member.userId : "poster",
      closedAt: scenario === "closed" ? new Date() : null,
    }]);
    if (scenario === "duplicate") tx.jobApplication.findUnique.mockResolvedValue({ id: "application" });
    await expect(applyForJob("role", null, new FormData())).resolves.toHaveProperty("error");
    expect(tx.jobApplication.create).not.toHaveBeenCalled();
  });

  it("scopes a status update to the posting owner and the matching application", async () => {
    const data = new FormData();
    data.set("status", "INTERESTED");
    db.jobApplication.updateMany.mockResolvedValue({ count: 0 });
    await expect(reviewJobApplication("role", "application", null, data)).resolves.toHaveProperty("error");
    expect(db.jobApplication.updateMany).toHaveBeenCalledWith({
      where: { id: "application", jobId: "role", job: { posterId: member.userId } },
      data: { status: "INTERESTED", reviewedAt: expect.any(Date) },
    });
  });

  it("requires the poster to set every application status before closing", async () => {
    session.mockResolvedValue({ ...member, userId: "poster" });
    tx.jobApplication.count.mockResolvedValue(1);
    await expect(closeJob("role")).resolves.toHaveProperty("error", expect.stringContaining("every applicant"));
    expect(tx.jobPosting.update).not.toHaveBeenCalled();

    tx.jobApplication.count.mockResolvedValue(0);
    await expect(closeJob("role")).resolves.toHaveProperty("success");
    expect(tx.jobPosting.update).toHaveBeenCalledOnce();
  });

  it("rejects admin bookmarking when the caller is not an admin", async () => {
    requireAdmin.mockRejectedValue(new Error("Not authorized."));
    await expect(setJobBookmark("role", null, new FormData())).rejects.toThrow("Not authorized.");
    expect(db.jobBookmark.createMany).not.toHaveBeenCalled();
  });
});

describe("resume downloads", () => {
  const request = new Request("http://localhost/api/jobs/applications/application/resume");
  const context = { params: Promise.resolve({ id: "application" }) };

  it("scopes resume access to the applicant and the job poster", async () => {
    db.jobApplication.findFirst.mockResolvedValue(null);
    const response = await downloadResume(request, context);
    expect(response.status).toBe(404);
    expect(db.jobApplication.findFirst).toHaveBeenCalledWith({
      where: { id: "application", OR: [{ applicantId: member.userId }, { job: { posterId: member.userId } }] },
      select: { resume: { select: { contents: true } } },
    });
  });

  it("downloads a PDF as a private attachment", async () => {
    db.jobApplication.findFirst.mockResolvedValue({ resume: { contents: new Uint8Array([1, 2, 3]) } });
    const response = await downloadResume(request, context);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(await response.bytes()).toEqual(new Uint8Array([1, 2, 3]));
  });
});
