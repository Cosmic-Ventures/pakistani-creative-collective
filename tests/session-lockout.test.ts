import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";

const { dbMock, cookiesMock, jwtVerifyMock } = vi.hoisted(() => ({
  dbMock: { adminFactor: { findUnique: vi.fn() }, user: { findUnique: vi.fn() } },
  cookiesMock: vi.fn(),
  jwtVerifyMock: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: dbMock }));
vi.mock("next/headers", () => ({ cookies: cookiesMock }));
vi.mock("jose", () => ({ jwtVerify: jwtVerifyMock, SignJWT: class {} }));
// react's cache() is identity outside a request scope.
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));

import { TRIAL_STARTS_AT } from "@/lib/trial-access";
import { passwordStamp } from "@/lib/security";
import { getSession } from "@/lib/session";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("SESSION_SECRET", "session-test-only");
  cookiesMock.mockResolvedValue({ get: () => ({ value: "a.valid.jwt" }) });
  jwtVerifyMock.mockResolvedValue({ payload: { stamp: passwordStamp("old"), userId: "u1", email: "a@b.co", role: "ADMIN" } });
});

// The lockout: a cookie whose signature verifies but whose account is gone (or
// whose database is briefly unreachable) made the edge think "signed in" while
// every page thought "signed out". proxy.ts bounced the visitor off
// /auth/signin, the header offered "Sign in", clicking it went nowhere, and only
// clearing cookies escaped. getSession has to report signed-out for both of
// these so the auth pages render and the person can sign in again.
describe("getSession with a valid token but no usable account", () => {
  it("reports signed out when the user row is gone", async () => {
    dbMock.user.findUnique.mockResolvedValue(null);
    await expect(getSession()).resolves.toBeNull();
  });

  it("reports signed out, not a crash, when the database is unreachable", async () => {
    dbMock.user.findUnique.mockRejectedValue(new Error("connection lost"));
    await expect(getSession()).resolves.toBeNull();
  });

  it("logs a database failure instead of swallowing it silently", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    dbMock.user.findUnique.mockRejectedValue(new Error("connection lost"));
    await getSession();
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("database unreachable"), expect.anything());
    spy.mockRestore();
  });

  it("names the orphaned user id so the report is diagnosable", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    dbMock.user.findUnique.mockResolvedValue(null);
    await getSession();
    expect(spy).toHaveBeenCalledWith(expect.stringContaining("u1"));
    spy.mockRestore();
  });

  it("still resolves a healthy session, taking the role from the database", async () => {
    dbMock.user.findUnique.mockResolvedValue({ email: "a@b.co", passwordHash: "old", role: "PAID", name: "Real Name" });
    await expect(getSession()).resolves.toEqual(
      expect.objectContaining({ userId: "u1", role: "PAID", name: "Real Name" })
    );
  });

  it("reports signed out for a bad signature without touching the database", async () => {
    jwtVerifyMock.mockRejectedValue(new Error("bad signature"));
    await expect(getSession()).resolves.toBeNull();
    expect(dbMock.user.findUnique).not.toHaveBeenCalled();
  });
});


describe("private preview access", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("only grants subscriber access to an approved linked account while the preview is active", async () => {
    vi.stubEnv("PUBLIC_LAUNCH", "false");
    vi.useFakeTimers();
    const approved = { email: "a@b.co", passwordHash: "old", role: "UNPAID", creative: { status: "APPROVED" } };
    dbMock.user.findUnique.mockResolvedValue(approved);
    vi.setSystemTime(TRIAL_STARTS_AT.getTime() - 1);
    expect(await getSession()).toMatchObject({ role: "UNPAID" });
    vi.setSystemTime(TRIAL_STARTS_AT);
    expect(await getSession()).toMatchObject({ role: "PAID", trial: true, previewMember: true });

    dbMock.user.findUnique.mockResolvedValue({ ...approved, creative: { status: "PENDING" } });
    expect(await getSession()).toMatchObject({ role: "UNPAID" });
    dbMock.user.findUnique.mockResolvedValue({ ...approved, creative: null });
    expect(await getSession()).toMatchObject({ role: "UNPAID" });

    dbMock.user.findUnique.mockResolvedValue(approved);
    vi.stubEnv("PUBLIC_LAUNCH", "true");
    expect(await getSession()).toMatchObject({ role: "UNPAID" });
  });
});

it("requires a new session after a password reset", async () => {
  dbMock.user.findUnique.mockResolvedValue({ email: "a@b.co", role: "PAID", passwordHash: "changed" });
  expect(await getSession()).toBeNull();
});

it("requires a verified, active admin session", async () => {
  dbMock.user.findUnique.mockResolvedValue({ email: "a@b.co", role: "ADMIN", passwordHash: "old" });
  expect(await getSession()).toBeNull();
  jwtVerifyMock.mockResolvedValue({ payload: { userId: "u1", role: "ADMIN", email: "a@b.co",
    stamp: passwordStamp("old"), sessionId: "verified" } });
  dbMock.adminFactor.findUnique.mockResolvedValueOnce({ sessionId: "replaced" }).mockResolvedValueOnce({ sessionId: "verified" });
  expect(await getSession()).toBeNull();
  expect(await getSession()).toMatchObject({ role: "ADMIN" });
  expect(dbMock.adminFactor.findUnique).toHaveBeenCalledWith({ where: { userId: "u1" }, select: { sessionId: true } });
});
