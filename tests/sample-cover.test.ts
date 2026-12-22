import sharp from "sharp";
import { expect, it } from "vitest";
import { sampleCover, readCovers } from "@/lib/sample-cover";

it("saves a real JPEG on its own sample and preserves other slots", async () => {
  const bytes = await sharp({ create: { width: 640, height: 360, channels: 3, background: "green" } }).jpeg().toBuffer();
  const form = new FormData();
  form.set("ws2Cover", "data:image/jpeg;base64," + bytes.toString("base64"));
  const covers = await readCovers(form, [{ cover: "previous" }]);
  expect(covers[1]).toBe("previous");
  expect(covers[2]).toMatch(/^data:image\/jpeg;base64,/);
  expect(covers[3]).toBeUndefined();
  expect(await sampleCover("", covers[2])).toBeUndefined();
});

it("rejects corrupt, remote and oversized cover submissions", async () => {
  for (const value of ["data:image/jpeg;base64,AAAA", "https://example.com/a.jpg", "data:image/jpeg;base64," + "a".repeat(350000)]) {
    await expect(sampleCover(value)).rejects.toThrow();
  }
});
