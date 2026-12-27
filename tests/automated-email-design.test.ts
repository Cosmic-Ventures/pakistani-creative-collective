import { expect, it } from "vitest";
import { samples } from "../scripts/email-samples";
import { EMAIL_TEMPLATES } from "@/lib/email-templates";

it("covers member templates, five admin variants and the community announcement", () => {
  expect(samples).toHaveLength(EMAIL_TEMPLATES.length + 6);
});

it.each(samples)("shares the approved layout for $name", ({ html }) => {
  expect(html).toContain('/brand/logo-square-white.png');
  expect(html).toContain('class="paper"');
  expect(html).toContain("font:16px/1.6");
  expect(html).not.toMatch(/Unsubscribe|\{\{|logo-light.png/);
  expect(html.match(/&mdash; Aneesa Talks/g)?.length ?? 0).toBeLessThanOrEqual(1);
});
