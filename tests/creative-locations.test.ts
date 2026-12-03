import { describe, it, expect, vi } from "vitest";
vi.mock("@/lib/db", () => ({ db: {} }));
import { locationsError } from "@/lib/creative-locations";

describe("locationsError", () => {
  it("accepts canonical City, Country picks", () => {
    expect(locationsError(["Karachi, Pakistan"], [])).toBeNull();
  });
  it("rejects new free text without a country", () => {
    expect(locationsError(["TX"], [])).not.toBeNull();
  });
  it("lets a creative keep a legacy value they already have stored", () => {
    expect(locationsError(["NJ/NYC", "Toronto, Canada"], ["NJ/NYC"])).toBeNull();
  });
  it("still caps at three", () => {
    expect(locationsError(["A, B", "C, D", "E, F", "G, H"], [])).not.toBeNull();
  });
});
