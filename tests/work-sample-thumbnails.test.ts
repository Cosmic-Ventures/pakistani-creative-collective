import { afterEach, expect, it, vi } from "vitest";
import { linkThumbnail } from "@/lib/link-thumbnail";

afterEach(() => vi.unstubAllGlobals());

it("normalizes public Vimeo URLs and loads the project cover", async () => {
  const thumbnail = "https://i.vimeocdn.com/video/123.jpg";
  const get = vi.fn().mockResolvedValue(Response.json({ thumbnail_url: thumbnail }));
  vi.stubGlobal("fetch", get);
  expect(await linkThumbnail("https://player.vimeo.com/video/123?share=copy")).toBe(thumbnail);
  expect(get.mock.calls[0][0]).toContain(encodeURIComponent("https://vimeo.com/123"));
});

it("falls back to page metadata on Vimeo lookup failure", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValue(
    new Response('<meta content="/cover.jpg" name="twitter:image">', { headers: { "content-type": "text/html" } })
  ));
  expect(await linkThumbnail("https://vimeo.com/123")).toBe("https://vimeo.com/cover.jpg");
});

it("supports direct images and YouTube without requests and skips missing links", async () => {
  const get = vi.fn();
  vi.stubGlobal("fetch", get);
  expect(await linkThumbnail("https://example.org/art.jpg")).toBe("https://example.org/art.jpg");
  expect(await linkThumbnail("https://youtu.be/abcdefghijk")).toContain("/abcdefghijk/");
  expect(await linkThumbnail(undefined)).toBeUndefined();
  expect(get).not.toHaveBeenCalled();
});

it.each(["https://example.org/project", "https://vimeo.com/123"])(
  "keeps the profile usable when the response body breaks for %s", async link => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(
      new ReadableStream({ start(controller) { controller.error(new Error("interrupted")); } }),
      { headers: { "content-type": "text/html" } }
    )));
    await expect(linkThumbnail(link)).resolves.toBeUndefined();
  }
);
