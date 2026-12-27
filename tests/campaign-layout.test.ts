import { expect, it } from "vitest";
import { MASS_EMAIL_DEF, renderTemplate } from "@/lib/email-templates";

function render(body: string, unsubscribeUrl = "") {
  return renderTemplate(MASS_EMAIL_DEF, { subject: "Hello {{firstName}}", preheader: "<Preview>", body },
    { firstName: "A & <B>", unsubscribeUrl });
}

it("keeps a letter personal without adding a title or an opt-out for non-subscribers", () => {
  const { subject, html } = render("Hello {{firstName}}\n\n- City: Lahore");
  expect(subject).toBe("Hello A & <B>");
  expect(html).toContain("Hello A &amp; &lt;B&gt;");
  expect(html).toContain("&lt;Preview&gt;");
  expect(html).toContain("<strong>City:</strong> Lahore");
  expect(html).not.toMatch(/<h1|Unsubscribe/);
});

it("renders a safe headline, image, button and subscriber footer", () => {
  const { html } = render("# Welcome {{firstName}}\r\n\r\n![Photo](https://example.org/photo.jpg)\n\n[Visit](https://example.org/)", "https://example.org/unsubscribe?id=1");
  expect(html).toMatch(/<h1[^>]*>Welcome A &amp; &lt;B&gt;<\/h1>/);
  expect(html).toContain('alt="Photo"');
  expect(html).toContain('class="mint" href="https://example.org/"');
  expect(html).toContain('href="https://example.org/unsubscribe?id=1"');
});

it.each(["", "# Update\n\n"])("uses the square mark and uniform copy size with prefix %j", (prefix) => {
  const { html } = render(prefix + "Hello\n\n[Visit](https://example.org)", "https://example.org/preferences");
  expect(html).toContain('/brand/logo-square-white.png" width="112" height="112"');
  const copy = html.slice(html.indexOf('class="paper"'));
  expect(copy.match(/font:(?:bold )?\d+px/g)).toEqual([
    "font:16px", "font:bold 16px", "font:16px", "font:16px",
  ]);
});
