import { describe, it, expect, vi, beforeEach } from "vitest";

const { dbMock, getSessionMock, sendNewCommunityPostNotificationMock } = vi.hoisted(() => ({
  dbMock: {
    creative: { findFirst: vi.fn() },
    post: { create: vi.fn() },
    reaction: { findUnique: vi.fn(), upsert: vi.fn(), delete: vi.fn() },
    comment: { create: vi.fn() },
    commentReport: { upsert: vi.fn() },
  },
  getSessionMock: vi.fn(),
  sendNewCommunityPostNotificationMock: vi.fn(async () => {}),
}));
vi.mock("@/lib/db", () => ({ db: dbMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/session", () => ({ getSession: getSessionMock }));
vi.mock("@/lib/email", () => ({ sendNewCommunityPostNotification: sendNewCommunityPostNotificationMock }));

import { createPost, toggleReaction, addComment, reportComment } from "@/lib/community-actions";

const PAID_SESSION = { userId: "user-1", email: "member@example.com", role: "PAID" as const };
const MY_CREATIVE = { id: "creative-1", firstName: "Zain", lastName: "Malik", commentSuspended: false };

function formData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("member creative gating", () => {
  it("rejects when not logged in", async () => {
    getSessionMock.mockResolvedValue(null);
    const result = await createPost(null, formData({ category: "RECENT_WORK", title: "Hi", body: "Body" }));
    expect(result).toEqual({ error: expect.stringContaining("paid member") });
    expect(dbMock.post.create).not.toHaveBeenCalled();
  });

  it("rejects an unpaid session", async () => {
    getSessionMock.mockResolvedValue({ ...PAID_SESSION, role: "UNPAID" });
    const result = await createPost(null, formData({ category: "RECENT_WORK", title: "Hi", body: "Body" }));
    expect(result).toEqual({ error: expect.stringContaining("paid member") });
  });

  it("rejects a paid user with no linked creative profile", async () => {
    getSessionMock.mockResolvedValue(PAID_SESSION);
    dbMock.creative.findFirst.mockResolvedValue(null);
    const result = await createPost(null, formData({ category: "RECENT_WORK", title: "Hi", body: "Body" }));
    expect(result).toEqual({ error: expect.stringContaining("linked to a creative profile") });
  });

  it("rejects a suspended member", async () => {
    getSessionMock.mockResolvedValue(PAID_SESSION);
    dbMock.creative.findFirst.mockResolvedValue({ ...MY_CREATIVE, commentSuspended: true });
    const result = await createPost(null, formData({ category: "RECENT_WORK", title: "Hi", body: "Body" }));
    expect(result).toEqual({ error: expect.stringContaining("suspended") });
  });
});

describe("createPost", () => {
  beforeEach(() => {
    getSessionMock.mockResolvedValue(PAID_SESSION);
    dbMock.creative.findFirst.mockResolvedValue(MY_CREATIVE);
    dbMock.post.create.mockResolvedValue({});
  });

  const tinyJpeg = "data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAGAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAgX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCVACmP/9k=";
  function coverWithDimensions(width: number, height: number) {
    const bytes = Buffer.from(tinyJpeg.split(",")[1], "base64");
    // The upload validator checks dimensions in the JPEG frame header.
    const marker = bytes.indexOf(Buffer.from([0xff, 0xc0]));
    bytes.writeUInt16BE(height, marker + 5);
    bytes.writeUInt16BE(width, marker + 7);
    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  }

  const image = coverWithDimensions(640, 480);
  const post = { category: "RECENT_WORK", title: "Film poster", body: "Our festival artwork." };

  it("stores the cover bytes and image description on the pending post", async () => {
    await expect(createPost(null, formData({ ...post, coverImage: image, coverAlt: " Green cover " })))
      .resolves.toEqual({ success: true });
    expect(dbMock.post.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        cover: { create: { width: 640, height: 480, alt: "Green cover", contents: expect.any(Uint8Array) } },
      }),
    });
  });

  it.each([undefined, ""])("requires a cover before saving or notifying admin", async (coverImage) => {
    await expect(createPost(null, formData(coverImage === undefined ? post : { ...post, coverImage })))
      .resolves.toHaveProperty("error", expect.stringContaining("Add a cover photo"));
    expect(dbMock.post.create).not.toHaveBeenCalled();
    expect(sendNewCommunityPostNotificationMock).not.toHaveBeenCalled();
  });

  it("rejects an invalid cover before saving anything", async () => {
    await expect(createPost(null, formData({ ...post, coverImage: "data:image/jpeg;base64,AAAA" })))
      .resolves.toHaveProperty("error", expect.stringContaining("valid"));
    expect(dbMock.post.create).not.toHaveBeenCalled();
  });

  it.each([
    [399, 500, "400 pixels"],
    [400, 700, "2:3 portrait"],
    [900, 450, "16:9 landscape"],
  ])("rejects a %sx%s cover outside the upload limits", async (width, height, message) => {
    await expect(createPost(null, formData({ ...post, coverImage: coverWithDimensions(width, height) })))
      .resolves.toHaveProperty("error", expect.stringContaining(message));
    expect(dbMock.post.create).not.toHaveBeenCalled();
  });

  it.each([[400, 600], [1600, 900]])("accepts a %sx%s cover at the aspect ratio limit", async (width, height) => {
    await expect(createPost(null, formData({ ...post, coverImage: coverWithDimensions(width, height) })))
      .resolves.toEqual({ success: true });
  });

  it("returns a usable error when uploads are submitted before the migration", async () => {
    dbMock.post.create.mockRejectedValueOnce({ code: "P2021" });
    await expect(createPost(null, formData({ ...post, coverImage: image })))
      .resolves.toHaveProperty("error", expect.stringContaining("Cover uploads are being set up"));
    expect(sendNewCommunityPostNotificationMock).not.toHaveBeenCalled();
  });

  it.each([undefined, "   "])("requires a non-blank region for Available for Work posts", async (region) => {
    const result = await createPost(
      null,
      formData({ category: "AVAILABLE_FOR_WORK", title: "Open for hire", body: "Body text", ...(region === undefined ? {} : { region }) })
    );
    expect(result).toEqual({ error: expect.stringContaining("Region") });
    expect(dbMock.post.create).not.toHaveBeenCalled();
  });

  it.each(["AVAILABLE_FOR_WORK", "SEEKING_COLLABORATORS", "EVENT", "OTHER"])(
    "accepts %s posts with an empty deadline",
    async (category) => {
      await expect(createPost(null, formData({
        ...post, category, region: "Lahore", expiresAt: "", coverImage: image,
      }))).resolves.toEqual({ success: true });
      expect(dbMock.post.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ category, expiresAt: undefined }),
      });
    },
  );

  it("rejects a post body over the word limit", async () => {
    const result = await createPost(
      null,
      formData({ category: "RECENT_WORK", title: "Title", body: "word ".repeat(501) })
    );
    expect(result).toEqual({ error: expect.stringContaining("500 words") });
  });

  it("creates a pending post under the member's own creative and notifies admin", async () => {
    const result = await createPost(
      null,
      formData({ category: "RECENT_WORK", title: "Wrapped a shoot", body: "Great crew, great result.", coverImage: image })
    );

    expect(dbMock.post.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        creativeId: "creative-1",
        category: "RECENT_WORK",
        title: "Wrapped a shoot",
        body: "Great crew, great result.",
      }),
    });
    expect(sendNewCommunityPostNotificationMock).toHaveBeenCalledWith("Zain Malik", "Wrapped a shoot", "RECENT_WORK");
    expect(result).toEqual({ success: true });
  });
});

describe("toggleReaction", () => {
  beforeEach(() => {
    getSessionMock.mockResolvedValue(PAID_SESSION);
    dbMock.creative.findFirst.mockResolvedValue(MY_CREATIVE);
  });

  it("creates a reaction when none exists", async () => {
    dbMock.reaction.findUnique.mockResolvedValue(null);
    await toggleReaction("post-1", "SUPPORT");
    expect(dbMock.reaction.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { postId: "post-1", creativeId: "creative-1", type: "SUPPORT" } })
    );
    expect(dbMock.reaction.delete).not.toHaveBeenCalled();
  });

  it("removes the reaction when clicking the same type again", async () => {
    dbMock.reaction.findUnique.mockResolvedValue({ id: "reaction-1", type: "SUPPORT" });
    await toggleReaction("post-1", "SUPPORT");
    expect(dbMock.reaction.delete).toHaveBeenCalledWith({ where: { id: "reaction-1" } });
    expect(dbMock.reaction.upsert).not.toHaveBeenCalled();
  });

  it("changes the reaction type when a different type is clicked", async () => {
    dbMock.reaction.findUnique.mockResolvedValue({ id: "reaction-1", type: "SUPPORT" });
    await toggleReaction("post-1", "INTERESTED");
    expect(dbMock.reaction.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { type: "INTERESTED" } })
    );
    expect(dbMock.reaction.delete).not.toHaveBeenCalled();
  });
});

describe("addComment", () => {
  beforeEach(() => {
    getSessionMock.mockResolvedValue(PAID_SESSION);
    dbMock.creative.findFirst.mockResolvedValue(MY_CREATIVE);
  });

  it("rejects a comment over the word limit", async () => {
    const result = await addComment("post-1", null, formData({ body: "word ".repeat(301) }));
    expect(result).toEqual({ error: expect.stringContaining("300 words") });
    expect(dbMock.comment.create).not.toHaveBeenCalled();
  });

  it("creates a comment live immediately", async () => {
    const result = await addComment("post-1", null, formData({ body: "Great work!" }));
    expect(dbMock.comment.create).toHaveBeenCalledWith({
      data: { postId: "post-1", creativeId: "creative-1", body: "Great work!" },
    });
    expect(result).toEqual({ success: true });
  });
});

describe("reportComment", () => {
  it("upserts a report keyed on comment + reporting member", async () => {
    getSessionMock.mockResolvedValue(PAID_SESSION);
    dbMock.creative.findFirst.mockResolvedValue(MY_CREATIVE);

    await reportComment("comment-1");

    expect(dbMock.commentReport.upsert).toHaveBeenCalledWith({
      where: { commentId_creativeId: { commentId: "comment-1", creativeId: "creative-1" } },
      update: {},
      create: { commentId: "comment-1", creativeId: "creative-1" },
    });
  });
});
