import { FALLBACK_PRICES } from "./membership-prices";

/**
 * The member-facing email templates, and the little markup language the admin
 * panel edits them in.
 *
 * 09/01 client round: "in a dream world there's a way for me to edit and revise
 * all mass email templates under the admin panel". So every email that goes to
 * an applicant or member is defined here as editable text, stored (once edited)
 * in the EmailTemplate table, and rendered through the same brand chrome as
 * before. The defaults below are the copy that ships; the database only ever
 * holds the client's overrides, so an un-edited template always tracks the code.
 *
 * The operational notifications that go to the PCC's own inbox (new
 * application, new contact request, new community post) are deliberately NOT in
 * here — they're structured summaries for triage, not copy anyone wants to
 * rewrite, and they'd break if their detail rows were edited away.
 *
 * ── The markup ───────────────────────────────────────────────────────────────
 * Blank line = new paragraph. Beyond that there are four special
 * shapes, chosen so a non-technical editor can't produce broken HTML:
 *
 *   [Button label](https://…)   a paragraph that is only this becomes a button
 *   - Label: value              a block of these becomes mint-labelled rows
 *   {{message}}                 a "block" variable alone becomes a quoted panel
 *   ![Alt text](https://…)      a hosted image block, HTTPS only
 *
 * Everything else is escaped and set as a paragraph, so pasted text can never
 * smuggle markup into an email. `{{variables}}` are substituted after the
 * structure is parsed, which is what keeps a member-supplied name from being
 * read as a button or a link.
 *
 * Imports nothing but the pure builders, so this module can also be bundled for
 * the browser — that's what powers the live preview in the template editor.
 */
import {
  appUrl,
  ctaButton,
  detailRow,
  emailShell,
  escapeHtml,
  paragraph,
  quotedPanel,
  signOff,
} from "./email-render";

export type VariableKind = "text" | "url" | "block";

export type TemplateVariable = {
  name: string;
  /** Shown beside the variable chip in the editor. */
  description: string;
  /** Stand-in used by the editor preview and the email-preview script. */
  sample: string;
  /** "url" is only valid inside a button target; "block" renders as a panel. */
  kind?: VariableKind;
};

export type EmailTemplateDef = {
  headline?: string;
  key: string;
  name: string;
  /** When this email goes out — the one-liner the admin list shows. */
  description: string;
  subject: string;
  preheader: string;
  body: string;
  variables: TemplateVariable[];
};

/** The editable half of a template: what the database stores. */
export type TemplateContent = {
  subject: string;
  preheader: string;
  body: string;
};

export const EMAIL_TEMPLATES: EmailTemplateDef[] = [
  {
    key: "application-received",
    name: "Application received",
    description: "Sent to an applicant the moment they submit the application form.",
    subject: "We’ve received your application to the PCC",
    preheader: "We’ll email you once we’ve reviewed your work.",
    body: `Hi {{firstName}},

Thanks for sending us your work! We’ll review your application and email you our decision.

If we need any changes, we’ll send you our notes and a link to edit your answers. You won’t have to start over.`,
    variables: [
      { name: "firstName", description: "Applicant's first name", sample: "Sara" },
    ],
  },
  {
    key: "application-resubmitted",
    name: "Application resubmitted",
    description: "Sent to an applicant the moment they resubmit requested changes.",
    subject: "We’ve received your updated application to the PCC",
    preheader: "Your changes are back with us for review.",
    body: `Hi {{firstName}},

Thanks for making those changes! Your application is back in review. We’ll email you our decision.`,
    variables: [
      { name: "firstName", description: "Applicant's first name", sample: "Sara" },
    ],
  },
  {
    key: "application-approved",
    headline: "Welcome to the PCC!",
    name: "Application approved",
    description: "Sent when you approve an application from the Applications tab.",
    subject: "Welcome to the PCC! Your profile is approved",
    preheader: "Watch the full tour and see your directory listing.",
    body: `Hi {{firstName}},

Your profile is approved! We’re so glad you’re part of the PCC.

Applications are open, and the directory is in private preview. Sign in with the account you used to apply. You’ll have free access to all membership features until the directory and paid memberships open to the public.

[Watch the tutorial]({{siteUrl}}/#tutorial)

Bookmark a creative you’d like to work with, browse open calls on Jobs or ask for a recommendation on the Community Dashboard.

Take a look at how your profile appears in the directory. To make changes, go to My Account → My Profile.

[View my profile]({{profileUrl}})`,
    variables: [
      { name: "firstName", description: "Creative's first name", sample: "Sara" },
      { name: "profileUrl", description: "Link to their public profile", sample: "https://pcc.aneesatalks.com/directory/sara-khan", kind: "url" },
      { name: "subscribeUrl", description: "Link to the subscribe page", sample: "https://pcc.aneesatalks.com/subscribe", kind: "url" },
      { name: "monthlyPrice", description: "Monthly membership price", sample: FALLBACK_PRICES.monthly },
    ],
  },
  {
    key: "application-revision",
    name: "Application needs revisions",
    description: "Sent when you flag an application for changes, with your note.",
    subject: "A few changes to your application to the PCC",
    preheader: "Your answers are saved. Open your application to make the changes.",
    body: `Hi {{firstName}},

Could you make the following changes so we can finish reviewing your application?

{{note}}

[Edit application]({{siteUrl}}/enroll)

Sign in with the account you used to apply. Your answers are saved.

Choose “Resubmit for review” when you’re ready. That’s how we’ll know you’re done.`,
    variables: [
      { name: "firstName", description: "Applicant's first name", sample: "Sara" },
      { name: "note", description: "What you asked them to revise", sample: "Please add at least one work sample and expand your bio to 100 characters.", kind: "block" },
    ],
  },
  {
    key: "application-rejected",
    name: "Application not accepted",
    description: "Sent when you reject an application.",
    subject: "An update on your application to the PCC",
    preheader: "We’ve finished reviewing your application.",
    body: `Hi {{firstName}},

We’ve reviewed your application and can’t offer you a place in the directory at this time.

We know how much work goes into putting a portfolio together. Thank you for taking the time to share yours with us.`,
    variables: [
      { name: "firstName", description: "Applicant's first name", sample: "Sara" },
    ],
  },
  {
    key: "contact-request-forwarded",
    headline: "New contact request",
    name: "Contact request forwarded",
    description: "Sent to a creative when you forward a contact request to them.",
    subject: "{{requesterName}} would like to connect through the PCC",
    preheader: "We’ve reviewed the request. You decide if you’d like an introduction.",
    body: `Hi {{firstName}},

{{requesterName}} reached out through the PCC. Here’s what they have in mind.

- From: {{requesterName}}
- Request type: {{requestType}}
- Timeline: {{timeline}}

{{message}}

Interested? Email us at pcc@aneesatalks.com with the person’s name and we’ll help make the introduction. If it’s not a fit, there’s no need to respond.`,
    variables: [
      { name: "firstName", description: "Creative's first name", sample: "Sara" },
      { name: "requesterName", description: "Who is trying to reach them", sample: "Imran Malik" },
      { name: "requestType", description: "Kind of request", sample: "Collaboration Opportunity" },
      { name: "timeline", description: "When they need someone", sample: "Within next 3 months" },
      { name: "message", description: "The requester's message", sample: "I'm producing a short film in Karachi this spring and would love to talk about you shooting it.", kind: "block" },
    ],
  },
  {
    key: "featured-creative",
    headline: "You’re a featured creative!",
    name: "Selected as featured creative",
    description: "Sent when you approve a feature request or feature a creative.",
    subject: "We’re featuring your work on the PCC!",
    preheader: "Here’s what people can see while you’re featured.",
    body: `Hi {{firstName}},

You’ll see “Featured” on your directory listing. While you’re featured, anyone who can access the directory can view your full profile, including your portfolio links, without a paid membership.

Your profile may also appear in This Month’s Spotlight at the top of the directory. We highlight up to four creatives there at a time.

Is there a project you’d love people to see first? You can update your links under My Account → My Profile.

[View your profile]({{profileUrl}})`,
    variables: [
      { name: "firstName", description: "Creative's first name", sample: "Sara" },
      { name: "profileUrl", description: "Link to their public profile", sample: "https://pcc.aneesatalks.com/directory/sara-khan", kind: "url" },
    ],
  },
  {
    key: "community-post-approved",
    headline: "Your post is live",
    name: "Community post approved",
    description: "Sent to a member when you approve their Community Dashboard post.",
    subject: "Your post is live on the Community Dashboard",
    preheader: "You can follow the conversation on the PCC.",
    body: `Hi {{firstName}},

Members can now read and comment on “{{postTitle}}”.

[Visit the Community Dashboard]({{siteUrl}}/auth/signin?next=%2Fcommunity)`,
    variables: [
      { name: "firstName", description: "Member's first name", sample: "Sara" },
      { name: "postTitle", description: "Title of their post", sample: "Seeking a gaffer for a Karachi shoot" },
    ],
  },
  {
    key: "community-post-rejected",
    name: "Community post not approved",
    description: "Sent to a member when you reject their Community Dashboard post.",
    subject: "We couldn’t publish your post on the PCC",
    preheader: "Get in touch if you’d like to ask about the decision.",
    body: `Hi {{firstName}},

We reviewed “{{postTitle}}” and decided against publishing it on the Community Dashboard.

If you’d like to ask about the decision, send us the post title through Customer Support in your account.

[Contact us]({{siteUrl}}/auth/signin?next=%2Faccount%3Ftab%3Dsupport)`,
    variables: [
      { name: "firstName", description: "Member's first name", sample: "Sara" },
      { name: "postTitle", description: "Title of their post", sample: "Seeking a gaffer for a Karachi shoot" },
    ],
  },
  {
    key: "comment-removed",
    name: "Comment removed",
    description: "Sent to a member when you remove one of their comments.",
    subject: "We removed a comment from the Community Dashboard",
    preheader: "You can ask us about the decision through Customer Support.",
    body: `Hi {{firstName}},

We removed one of your comments from the Community Dashboard. If you’d like to ask why, please include the post title when you get in touch.

[Contact Customer Support]({{siteUrl}}/auth/signin?next=%2Faccount%3Ftab%3Dsupport)`,
    variables: [
      { name: "firstName", description: "Member's first name", sample: "Sara" },
    ],
  },
  {
    key: "password-reset",
    headline: "Reset your password",
    name: "Password reset",
    description: "Sent when someone asks to reset their password from the sign-in page.",
    subject: "Reset your password for the PCC",
    preheader: "Your link expires in one hour.",
    body: `Hi {{firstName}},

We received a password reset request for your account on the PCC. This link expires in {{expiryHours}} hour.

[Choose a new password]({{resetUrl}})

If you didn’t request this, you can ignore this email. Your password will stay the same.`,
    variables: [
      { name: "firstName", description: "The member's first name", sample: "Sara" },
      { name: "resetUrl", description: "One-time reset link", sample: "https://pcc.aneesatalks.com/auth/reset?token=example", kind: "url" },
      { name: "expiryHours", description: "How long the link stays valid", sample: "1" },
    ],
  },
];

/**
 * Available to every template without being declared, because every template
 * may want to link back to the site. Filled in from NEXT_PUBLIC_APP_URL, so the
 * copy never hard-codes a domain that changes between environments.
 */
export const GLOBAL_VARIABLES: TemplateVariable[] = [
  { name: "siteUrl", description: "The PCC website address", sample: "https://pcc.aneesatalks.com", kind: "url" },
];

/**
 * Not a saved template — there's nothing in EMAIL_TEMPLATES or the
 * EmailTemplate table for it. This is the shared shape the admin panel's
 * one-off Mass Email composer renders against: whatever she types in that
 * form is the "content", substituted through the exact same markup and
 * escaping rules as every other email. `firstName` is the only per-recipient
 * variable, because it's the one thing every mass-email audience (users,
 * applicants, or both) reliably has.
 */
export const MASS_EMAIL_DEF: EmailTemplateDef = {
  key: "mass-email",
  name: "Mass email",
  description: "A one-off email composed and sent to a chosen set of recipients from the admin panel.",
  subject: "",
  preheader: "",
  body: "",
  variables: [
    { name: "firstName", description: "Recipient's first name", sample: "Sara" },
    { name: "unsubscribeUrl", description: "Newsletter preference link, added automatically for opted-in recipients", sample: "https://pcc.aneesatalks.com/newsletter/unsubscribe?token=preview", kind: "url" },
  ],
};

export const TEMPLATE_BY_KEY: Record<string, EmailTemplateDef> = Object.fromEntries(
  EMAIL_TEMPLATES.map((t) => [t.key, t])
);

export type TemplateKey = string;

export function getTemplateDef(key: string): EmailTemplateDef | undefined {
  return TEMPLATE_BY_KEY[key];
}

/** The shipped copy, used whenever the database holds no override. */
export function defaultContent(def: EmailTemplateDef): TemplateContent {
  return { subject: def.subject, preheader: def.preheader, body: def.body };
}

export function sampleValues(def: EmailTemplateDef): Record<string, string> {
  return Object.fromEntries([...GLOBAL_VARIABLES, ...def.variables].map((v) => [v.name, v.sample]));
}

/** Everything the editor offers as a chip, and everything `save` will accept. */
export function allVariables(def: EmailTemplateDef): TemplateVariable[] {
  return [...def.variables, ...GLOBAL_VARIABLES];
}

const VARIABLE_RE = /\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g;

/**
 * Any `{{name}}` in the edited text that this template doesn't actually supply.
 * Saving is refused when this is non-empty: a typo'd variable would otherwise
 * reach a real member's inbox as literal `{{frstName}}`, and nobody would know
 * until they replied to say so.
 */
export function unknownVariables(def: EmailTemplateDef, content: TemplateContent): string[] {
  const known = new Set(allVariables(def).map((v) => v.name));
  const found = new Set<string>();
  for (const text of [content.subject, content.preheader, content.body]) {
    for (const m of text.matchAll(VARIABLE_RE)) {
      if (!known.has(m[1])) found.add(m[1]);
    }
  }
  return [...found];
}

/** Plain-text substitution, for the subject line. */
function substitutePlain(text: string, vars: Record<string, string>): string {
  return text.replace(VARIABLE_RE, (_m, name: string) => vars[name] ?? "");
}

/** Substitution into HTML body text — every value is escaped as it goes in. */
function substituteEscaped(text: string, vars: Record<string, string>): string {
  return escapeHtml(text).replace(VARIABLE_RE, (_m, name: string) => escapeHtml(vars[name] ?? ""));
}

/**
 * Only ever called on a button target. Templates link to the PCC's own pages, so
 * anything that isn't an http(s) URL is a mistake (or a `javascript:` payload
 * pasted in) and falls back to the site root rather than shipping as-is.
 */
function safeUrl(raw: string, vars: Record<string, string>): string {
  const url = substitutePlain(raw, vars).trim();
  return /^https?:\/\//i.test(url) ? url : appUrl();
}

const BUTTON_RE = /^\[([^\]]+)\]\(([^)]+)\)$/;
const IMAGE_RE = /^!\[([^\]]*)\]\((https:\/\/[^)]+)\)$/i;

function renderBlock(def: EmailTemplateDef, block: string, vars: Record<string, string>): string {
  if (block === "[Watch the tutorial]({{siteUrl}}/#tutorial)") {
    const site = escapeHtml(appUrl());
    return `<p style="margin:0 0 22px"><a href="${site}/#tutorial"><img src="${site}/brand/tutorial-email.jpg" alt="Watch the tutorial" width="496" style="display:block;width:100%;max-width:496px;height:auto;border:0;border-radius:16px"></a></p>`;
  }
  const image = block.match(IMAGE_RE);
  if (image) {
    const src = safeUrl(image[2], vars);
    if (src.startsWith("https://")) return `<p style="margin:0 0 16px;"><img src="${escapeHtml(src)}" alt="${substituteEscaped(image[1], vars)}" width="496" style="display:block;width:100%;max-width:496px;height:auto;border:0;border-radius:20px;" /></p>`;
  }
  const button = block.match(BUTTON_RE);
  if (button) {
    return ctaButton(safeUrl(button[2], vars), substituteEscaped(button[1], vars));
  }

  const lines = block.split("\n").map((l) => l.trim());
  if (lines.every((l) => l.startsWith("- "))) {
    return lines
      .map((l) => {
        const rest = l.slice(2);
        const colon = rest.indexOf(":");
        // A dash line without a label is still a row, just an unlabelled one.
        if (colon === -1) return paragraph(substituteEscaped(rest, vars));
        return detailRow(
          substituteEscaped(rest.slice(0, colon), vars),
          substitutePlain(rest.slice(colon + 1).trim(), vars)
        );
      })
      .join("\n");
  }

  const soleVariable = block.match(/^\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}$/);
  if (soleVariable) {
    const variable = def.variables.find((v) => v.name === soleVariable[1]);
    if (variable?.kind === "block") return quotedPanel(vars[variable.name] ?? "");
  }

  return paragraph(substituteEscaped(block, vars).replace(/\n/g, "<br />"));
}

/**
 * Turn an edited template plus its values into a ready-to-send email.
 *
 * The sign-off is appended rather than left in the editable body: it's the one
 * piece of the email that should look the same in every message, and an editor
 * who deletes it by accident shouldn't be able to ship an unsigned email.
 */
export function renderTemplate(
  def: EmailTemplateDef,
  content: TemplateContent,
  values: Record<string, string>
): { subject: string; html: string } {
  // `siteUrl` is available to every template without each one declaring it.
  const vars: Record<string, string> = { siteUrl: appUrl(), ...values };

  const blocks = content.body
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const subject = substitutePlain(content.subject, vars);
  const preview = substituteEscaped(content.preheader, vars);
  const campaign = def.key === MASS_EMAIL_DEF.key;
  const title = campaign && blocks[0]?.match(/^# (.+)$/);
  if (title) blocks.shift();
  const body = blocks.map((block) => renderBlock(def, block, vars)).join("\n");
  return {
    subject,
    html: emailShell(
      body + "\n" + signOff(),
      preview,
      title ? substituteEscaped(title[1], vars) : escapeHtml(def.headline ?? ""),
      campaign && vars.unsubscribeUrl ? safeUrl(vars.unsubscribeUrl, vars) : ""
    ),
  };
}
