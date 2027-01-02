/**
 * The pure HTML builders every PCC email is assembled from.
 *
 * Split out of `email.ts` deliberately: this module imports nothing but itself,
 * so it can run in the browser as well as on the server. That's what lets the
 * admin email-template editor render a live preview of what an email will look
 * like — `email.ts` pulls in Resend and Stripe and can never be bundled for the
 * client.
 *
 * Inline styles throughout, because most mail clients (Gmail included) strip
 * <style> blocks, and table-based layout because that's still the only thing
 * that renders consistently across them.
 */

const BRAND_GREEN = "#294D3D";
const BRAND_CREAM = "#FFFCF9";
const BRAND_MINT = "#C1F8D3";
const BODY_FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const HEADING_FONT = "Georgia, 'Times New Roman', serif";

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "https://pcc.aneesatalks.com";
}

export function greeting(firstName: string): string {
  return `<p style="margin:0 0 16px;">Hi ${escapeHtml(firstName)},</p>`;
}

export function paragraph(html: string): string {
  return `<p style="margin:0 0 16px;">${html}</p>`;
}

export function signOff(): string {
  return `<p style="margin:24px 0 0;border-top:1px solid ${BRAND_MINT};padding-top:16px;font:16px/1.6 'DM Sans',${BODY_FONT}"><strong>— The PCC Team 🇵🇰</strong></p>`;
}

// Escapes its own value, so call sites can pass member-supplied text directly
// and can't forget. `paragraph()` deliberately does NOT escape — it takes
// composed HTML — so anything user-supplied going in there must be escaped first.
export function detailRow(label: string, value: string): string {
  return `<p style="margin:0 0 8px;"><strong>${label}:</strong> ${escapeHtml(value)}</p>`;
}

// Applicant-supplied text goes into these emails, so it has to be escaped
// before interpolation — an unescaped bio or message could otherwise break the
// layout or smuggle markup into the admin's inbox.
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function escapeMultiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, "<br />");
}

// Long-form applicant text (a bio) set apart from the one-line detail rows.
export function quotedBlock(label: string, value: string): string {
  return `
    <p style="margin:16px 0 6px;"><strong>${label}:</strong></p>
    ${quotedPanel(value)}`;
}

/** The panel on its own, for templates that introduce it in their own prose. */
export function quotedPanel(value: string): string {
  return `
    <div class="mint" style="background-color:${BRAND_MINT}; border-radius:12px; padding:14px 18px; margin:0 0 16px; color:${INK};">
      ${escapeMultiline(value)}
    </div>`;
}

export function linkRow(label: string, href: string): string {
  const safe = escapeHtml(href);
  const url = /^https?:\/\//i.test(href) ? safe : `https://${safe}`;
  return `<p style="margin:0 0 8px;"><strong>${label}:</strong> <a href="${url}" style="color:${BRAND_GREEN};">${safe}</a></p>`;
}

// Compact shell for internal admin notifications — same brand chrome, but the
// body skips the greeting/sign-off framing since these are operational, not
// member-facing.
export function adminEmailShell(title: string, bodyHtml: string): string {
  return emailShell(bodyHtml + signOff(), "", escapeHtml(title));
}

// Inline the palette because inboxes cannot access the site's CSS.
const INK = "#2A1511";
const DEEP = "#162920";
const LIFT = `border:2px solid ${INK};box-shadow:4px 5px 0 ${INK};`;

export function ctaButton(url: string, label: string) {
  return `<p style="margin:22px 0 26px"><a class="mint" href="${escapeHtml(url)}" style="display:inline-block;${LIFT}background-color:${BRAND_MINT};color:${INK};border-radius:999px;padding:12px 23px;font:bold 16px/1.3 'DM Sans',${BODY_FONT};text-decoration:none">${label}</a></p>`;
}

// Body, preview and headline contain already escaped markup.
export function emailShell(body: string, preview = "", headline = "", unsubscribe = "") {
  const site = escapeHtml(appUrl());
  const colors = `
    .forest {background-color:${BRAND_GREEN}!important;color:${BRAND_CREAM}!important}
    .deep {background-color:${DEEP}!important;color:${BRAND_CREAM}!important}
    .paper {background-color:${BRAND_CREAM}!important;color:${INK}!important}
    .mint {background-color:${BRAND_MINT}!important;color:${INK}!important}
    .credit, .credit a {color:${BRAND_MINT}!important}
  `;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>Pakistani Creative Collective</title>
<style>
:root {color-scheme:light dark}
@media (prefers-color-scheme: dark){${colors}}
${colors.replace(/\./g, "[data-ogsc] .")}
@media(max-width:480px){.paper{padding:23px 20px!important}h1{font-size:34px!important}}
</style></head>
<body class="forest" style="margin:0;background-color:${BRAND_GREEN}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preview}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="forest" style="background-color:${BRAND_GREEN};color:${BRAND_CREAM}">
<tr><td align="center" class="deep" style="padding:14px;background-color:${DEEP}">
<a href="${site}" style="color:${BRAND_CREAM}"><img src="${site}/brand/logo-square-white.png" width="112" height="112" alt="Pakistani Creative Collective" style="display:block;border:0;color:${BRAND_CREAM};font:bold 17px ${HEADING_FONT}"></a>
</td></tr>
<tr><td align="center" style="padding:28px 18px 34px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="table-layout:fixed;max-width:580px;overflow-wrap:anywhere;word-break:break-word">
${headline ? `<tr><td align="center" style="padding:4px 6px 26px"><h1 class="credit" style="margin:0;color:${BRAND_MINT};font:normal 46px/1.06 'DM Serif Display',${HEADING_FONT};letter-spacing:-1px">${headline}</h1></td></tr>` : ""}
<tr><td align="left" class="paper" style="background-color:${BRAND_CREAM};color:${INK};border-radius:24px;${LIFT}padding:32px;font:16px/1.6 'DM Sans',${BODY_FONT}">
${body}
</td></tr>
<tr><td align="center" class="credit" style="padding:26px 6px 0;font:16px/1.6 'DM Sans',${BODY_FONT};color:${BRAND_MINT}">
<a href="${site}" style="color:${BRAND_MINT}">Pakistani Creative Collective</a> &middot; Curated by <a href="https://aneesatalks.com" style="color:${BRAND_MINT}">Aneesa Talks</a>
${unsubscribe ? `<p style="margin:10px 0 0">You opted in to newsletters from the PCC. <a href="${escapeHtml(unsubscribe)}" style="color:${BRAND_MINT}">Unsubscribe</a></p>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}
