import { expect, it, vi } from "vitest";
import { activityReport, startDay, summarize } from "@/lib/member-activity";
import { recordView } from "@/lib/activity-actions";

const mocks = vi.hoisted(() => ({ findMany: vi.fn(), session: vi.fn(), upsert: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { memberActivity: mocks } }));
vi.mock("@/lib/session", () => ({ getSession: mocks.session }));

it("counts members once per metric across days and includes repeat views", () => {
  const day = new Date("2027-01-01T00:00:00Z");
  const previous = startDay(2, day);
  expect(previous.toISOString()).toBe("2026-12-31T00:00:00.000Z");
  expect(summarize([
    { day, member: "a", logins: 1, directory: 2, profiles: 0 },
    { day: previous, member: "a", logins: 2, directory: 1, profiles: 1 },
    { day, member: "b", logins: 0, directory: 1, profiles: 3 },
  ])).toEqual([
    { metric: "logins", people: 1, total: 3 },
    { metric: "directory", people: 2, total: 4 },
    { metric: "profiles", people: 2, total: 4 },
  ]);
});

it("distinguishes a pending migration from no activity", async () => {
  mocks.findMany.mockRejectedValueOnce({ code: "P2021" });
  expect(await activityReport(7)).toBeNull();
});

it("rejects forged login events, anonymous traffic and admins", async () => {
  vi.stubEnv("SESSION_SECRET", "test");
  mocks.session.mockResolvedValueOnce(null).mockResolvedValueOnce({ role: "ADMIN", userId: "a" });
  // @ts-expect-error simulate invalid input over the network
  await recordView("logins");
  await recordView("directory");
  await recordView("profiles");
  expect(mocks.session).toHaveBeenCalledTimes(2);
  expect(mocks.upsert).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
});
