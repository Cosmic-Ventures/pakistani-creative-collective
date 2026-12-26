import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TOTP } from "otpauth";
import { beginAdminLogin, completeAdminLogin, readChallenge } from "@/lib/admin-factor";

const mocks = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  send: vi.fn(),
  adminFactor: { findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  user: { findUnique: vi.fn(), update: vi.fn() },
  securityEvent: { create: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ db: mocks }));
vi.mock("next/headers", () => ({ cookies: () => ({
  get: (name: string) => ({ value: mocks.jar.get(name) }),
  set: (name: string, value: string) => mocks.jar.set(name, value),
}) }));
vi.mock("resend", () => ({ Resend: class { emails = { send: mocks.send }; } }));

const admin = { id: "test", email: "admin@example.test", passwordHash: "example", role: "ADMIN" };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.jar.clear();
  vi.stubEnv("SESSION_SECRET", "temporary-test-key");
  vi.stubEnv("RESEND_API_KEY", "mock");
  mocks.user.findUnique.mockResolvedValue(admin);
  mocks.user.update.mockResolvedValue({ failedLoginAttempts: 1 });
  mocks.adminFactor.findUnique.mockResolvedValue(null);
  mocks.send.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it("requires the mailbox and authenticator, then disallows reusing a time step", async () => {
  vi.useFakeTimers();
  await beginAdminLogin(admin, "/admin");
  const pending = await readChallenge();
  expect(mocks.send.mock.calls[0][0].to).toEqual(admin.email);
  const token = new TOTP({ secret: pending!.seed! }).generate();
  expect(await completeAdminLogin(token, "wrong")).toBeNull();
  expect(await completeAdminLogin("invalid", String(pending!.code))).toBeNull();
  expect(mocks.adminFactor.create).not.toHaveBeenCalled();
  expect(await completeAdminLogin(token, String(pending!.code))).toMatchObject({ next: "/admin" });
  expect(await readChallenge()).toBeNull();
  const factor = mocks.adminFactor.create.mock.calls[0][0].data;
  expect(factor.encryptedSeed).not.toContain(pending!.seed);
  mocks.adminFactor.findUnique.mockResolvedValue(factor);
  await beginAdminLogin(admin, "/admin");
  mocks.adminFactor.updateMany.mockResolvedValue({ count: 0 });
  expect(await completeAdminLogin(token, "")).toBeNull();
  expect(mocks.adminFactor.updateMany).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ lastStep: { lt: factor.lastStep } }),
  }));
});

it("expires the setup challenge after five minutes", async () => {
  vi.useFakeTimers();
  await beginAdminLogin(admin, "/admin");
  vi.advanceTimersByTime(301000);
  expect(await readChallenge()).toBeNull();
});

it("withholds setup when email delivery is unavailable", async () => {
  mocks.send.mockResolvedValue({ error: { message: "unavailable" } });
  expect(await beginAdminLogin(admin, "/admin")).toMatch(/could not send/i);
  expect(await readChallenge()).toBeNull();
});
