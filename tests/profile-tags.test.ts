import { beforeEach, expect, it, vi } from "vitest";
import { saveProfileTags } from "@/lib/profile-actions";

const { session, updateMany } = vi.hoisted(() => ({
  session: vi.fn(),
  updateMany: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getSession: session }));
vi.mock("@/lib/db", () => ({ db: { creative: { updateMany } } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

function save(...roles: string[]) {
  const form = new FormData();
  form.set("userId", "someone-else");
  roles.forEach(role => form.append("roles", role));
  return saveProfileTags(null, form);
}

beforeEach(() => {
  vi.clearAllMocks();
  session.mockResolvedValue({ userId: "owner", role: "FREE" });
  updateMany.mockResolvedValue({ count: 1 });
});

it("saves only the approved owner's roles in priority order, including custom tags", async () => {
  expect(await save(" Writer ", "Actor", "writer", "Sound Artist")).toEqual({ success: true });
  expect(updateMany).toHaveBeenCalledWith({
    where: { userId: "owner", status: "APPROVED" },
    data: { roles: ["Writer", "Actor", "Sound Artist"] },
  });
});

it("reports failure when no approved linked profile matches", async () => {
  updateMany.mockResolvedValue({ count: 0 });
  expect(await save("Actor")).toHaveProperty("error");
});

it("rejects signed-out requests", async () => {
  session.mockResolvedValue(null);
  expect(await save("Actor")).toHaveProperty("error");
  expect(updateMany).not.toHaveBeenCalled();
});

it("rejects empty lists and malformed tags", async () => {
  for (const roles of [[], [" "], ["A,B"], ["x".repeat(101)]]) {
    expect(await save(...roles)).toHaveProperty("error");
  }
  expect(updateMany).not.toHaveBeenCalled();
});
