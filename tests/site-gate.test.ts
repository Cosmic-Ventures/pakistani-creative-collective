import { describe, it, expect } from "vitest";
import { isPrelaunchAllowed } from "@/lib/site-gate";

describe("pre-launch curtain", () => {
  it("keeps the emailed unsubscribe link reachable while signed out", () => {
    expect(isPrelaunchAllowed("/newsletter/unsubscribe")).toBe(true);
  });
  it("opens About without exposing the team’s full directory profiles", () => {
    expect(isPrelaunchAllowed("/about")).toBe(true);
    expect(isPrelaunchAllowed("/directory/aneesa-khan")).toBe(false);
    expect(isPrelaunchAllowed("/jobs")).toBe(false);
    expect(isPrelaunchAllowed("/community")).toBe(false);
  });
  it("still hides unfinished tabs", () => {
    expect(isPrelaunchAllowed("/directory")).toBe(false);
    expect(isPrelaunchAllowed("/admin")).toBe(false);
  });
});
