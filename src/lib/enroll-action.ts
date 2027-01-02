"use server";

import { revisionOf } from "./application-revision";
import { readCovers, coverError } from "./sample-cover";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "./db";
import { sendEnrollmentNotification } from "./email";
import { shortExperienceLevel } from "./experience-levels";
import type { Issue } from "./enrollment-progress";
import { draftSubmission } from "./draft-submission";
import { getSession, requireAdmin } from "./session";
import { saveCreativeLocations } from "./creative-locations";

function toSlug(first: string, last: string): string {
  const base = `${first}-${last}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return base || "creative";
}

/**
 * The shortest free slug for this name.
 *
 * `startsWith` is a prefix match, so the candidate set includes unrelated
 * names that merely begin the same way: an existing "ali-khanna" made a new
 * Ali Khan land on "ali-khan-1" even though "ali-khan" was free, and an
 * existing "ali-khan-2020" pushed the next one to "ali-khan-2021". The rows
 * are still fetched by prefix (that's the only indexable way to ask), but only
 * the ones that are genuinely `base` or `base-<n>` are allowed to consume a
 * number.
 */
async function uniqueSlug(first: string, last: string): Promise<string> {
  const base = toSlug(first, last);
  const candidates = await db.creative.findMany({
    where: { slug: { startsWith: base } },
    select: { slug: true },
  });

  const taken = new Set(candidates.map((c) => c.slug));
  if (!taken.has(base)) return base;

  const suffixed = new RegExp(`^${base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-(\\d+)$`);
  const used = candidates
    .map((c) => c.slug.match(suffixed))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => parseInt(m[1], 10));

  return `${base}-${(used.length ? Math.max(...used) : 0) + 1}`;
}

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Website and work-sample link fields are plain text now, not `type="url"`
 * (see EnrollForm.tsx for why), so a bare "www.site.com" with no scheme is
 * expected and common. Every place that renders these as an `<a href>` (the
 * admin applications list, the public profile page) treats the stored string
 * as an absolute URL, so a schemeless value would silently render as a
 * broken relative link — add the scheme once, here, rather than at every
 * render site.
 */
function ensureScheme(value: string): string {
  return value && !/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? `https://${value}` : value;
}

/**
 * Server-side mirror of the form's own required-field rules. Only essentials are
 * enforced (08/08 client round): portfolio URL, availability, references and all
 * three work samples are optional, so an emerging creative with none of them can
 * still apply. Messages are explicit rather than Zod's default "Invalid input" —
 * this text is what the applicant sees if anything slips past the client check.
 */
const EnrollSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  pronouns: z.string().optional(),
  email: z.email("A valid email address is required"),
  phone: z.string().optional(),
  address: z.string().optional(),
  location: z.string().optional(),
  locations: z.string().optional(),
  howHeard: z.string().optional(),
  headshotLink: z.string().min(1, "A professional headshot is required"),
  bio: z
    .string()
    .min(100, "Bio must be at least 100 characters")
    .refine((b) => wordCount(b) <= 200, "Bio must be 200 words or fewer"),
  previousCollaborators: z.string().optional(),
  unionMemberships: z.string().optional(),
  education: z.string().optional(),
  pccGoals: z.string().optional(),
  additionalNotes: z.string().optional(),
  rolesOther: z.string().optional(),
  mediumsOther: z.string().optional(),
  experienceLevel: z.string().min(1, "Select your experience level"),
  yearsExperience: z.string().optional(),
  completedProjects: z.string().optional(),
  notableAchievements: z.string().optional(),
  website: z.string().optional(),
  imdb: z.string().optional(),
  instagram: z.string().optional(),
  linkedin: z.string().optional(),
  vimeo: z.string().optional(),
  rateStructure: z.string().optional(),
  rateCurrency: z.string().optional(),
  rateRangeAmount: z.string().optional(),
  ratePublic: z.string().optional(),
  availability: z.string().optional(),
  travel: z.string().optional(),
  languages: z.string().optional(),
  specialSkills: z.string().optional(),
  equipment: z.string().optional(),
  collaborationPreferences: z.string().optional(),
  references: z.string().optional(),
  referralName: z.string().optional(),
  consentPromo: z.string().optional(),
});

export type EnrollResult = { error: string; issue?: Issue } | { success: true };

const ENROLLMENT_BLOCKER_FIELDS = new Set([
  "firstName",
  "lastName",
  "email",
  "headshotLink",
  "bio",
  "roles",
  "mediums",
  "experienceLevel",
  "consents",
]);

/**
 * Records the reason a click was stopped in the browser before the real form
 * action could run. Field names are allow-listed and contain no applicant data.
 * This closes the diagnostic blind spot behind every report that the submit
 * button "did nothing": Vercel can now distinguish a validation blocker from a
 * request that reached the database.
 */
export async function reportEnrollmentBlockers(fields: string[]): Promise<void> {
  const session = await getSession();
  const safeFields = Array.isArray(fields)
    ? [...new Set(fields.filter((field) => ENROLLMENT_BLOCKER_FIELDS.has(field)))].slice(0, 10)
    : [];

  console.warn(
    `[enroll] client blocked before submit: ${safeFields.length ? safeFields.join(", ") : "unknown"}${
      session ? "" : " (session expired)"
    }`
  );
}

/**
 * The applicant must never see a click that does nothing.
 *
 * Every early return below already carries a human-readable message, but an
 * *unexpected* throw had no such guarantee: `uniqueSlug` queries the database
 * outside the try/catch that guards the insert, so a slow pool or a brief
 * outage rejected the whole Server Action. `useActionState` then never receives
 * a result, the form renders no banner, and the applicant is left staring at a
 * button that did nothing — the exact failure this form has already been
 * bitten by twice (AGENTS.md gotchas #17 and #21).
 *
 * So the real work happens in `attemptEnrollment`, which only ever returns a
 * message or null, and this wrapper turns anything it failed to anticipate into
 * a message too. `redirect()` stays outside the try: it signals success by
 * throwing, and catching that would turn a saved application into an error.
 */
export async function enrollAction(
  _prev: EnrollResult | null,
  formData: FormData
): Promise<EnrollResult> {
  let result: Submission;
  try {
    result = await attemptEnrollment(formData);
  } catch {
    console.error("[enroll] rejected: unexpected failure");
    return {
      issue: "server",
      error:
        "Something went wrong on our side and your application wasn't saved — nothing you typed has been lost. " +
        "Please try again in a moment, and email pcc@aneesatalks.com if it keeps happening.",
    };
  }
  if ("error" in result) return result;

  redirect(formData.has("revisionOf") ? "/enroll/success?updated=1" : "/enroll/success");
}

type Submission = { error: string; issue?: Issue } | { creativeId: string };
type Assisted = { actor: string; userId: string; id: string; updatedAt: Date; email: string };
const stale = "This draft changed or was submitted. Refresh Application progress before continuing.";

export async function submitDraftAsAdmin(_previous: string, request: FormData): Promise<string> {
  const admin = await requireAdmin();
  const id = request.get("id");
  if (request.get("confirmed") !== "on") return "Confirm that the applicant requested submission.";
  if (typeof id !== "string" || !id) return stale;
  let result: Submission;
  try {
    const draft = await db.enrollmentDraft.findUnique({
      where: { id }, include: { user: { select: { email: true } } },
    });
    if (!draft || draft.updatedAt.toISOString() !== request.get("version")) return stale;
    const { userId, updatedAt, user: { email } } = draft;
    const prepared = draftSubmission(draft.data, email);
    if (!prepared.form) return prepared.error;
    result = await attemptEnrollment(prepared.form, { actor: admin.userId, id, userId, updatedAt, email });
  } catch {
    return "Could not verify the draft. Refresh the page and try again.";
  }
  if ("error" in result) return result.error;
  redirect(`/admin/applications/${result.creativeId}`);
}

// Private helper. The applicant action never receives an assisted context from the browser.
async function attemptEnrollment(formData: FormData, assisted?: Assisted): Promise<Submission> {
  const session = assisted ?? await getSession();
  if (!session || (formData.has("draftOwner") && formData.get("draftOwner") !== session.userId)) {
    // 09/01: an applicant hit a submit that "did nothing". The POST reached us
    // and returned an error result, but nothing was written anywhere, so there
    // was no way to tell which of these early returns fired. Every one of them
    // logs now — these lines are what make the next report diagnosable from the
    // Vercel logs alone, instead of by inference from an empty database.
    console.error("[enroll] rejected: no session on submit");
    return {
      issue: "session",
      error:
        "Your sign-in seems to have expired. Open this page in a new tab, sign in again, and your saved progress will be waiting.",
    };
  }

  let locations: string[] = [];
  try {
    const value = JSON.parse(String(formData.get("locations") ?? "[]"));
    if (!Array.isArray(value)) throw new Error("invalid locations");
    locations = [...new Set(value.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean))];
  } catch {
    return { issue: "locations", error: "Choose your locations from the searchable city list and try again." };
  }
  if (locations.length > 3 || locations.some((x) => (!assisted && !x.includes(",")) || x.length > 160)) {
    return { issue: "locations", error: "Choose up to three city and country locations from the list." };
  }
  formData.set("location", locations[0] ?? "");

  // Every applicant is signed in to reach this action, so the new listing
  // should always be linked to their account (Creative.userId is unique) —
  // without this, the admin Users tab and the member's own "My Profile" tab
  // both silently show no linked profile even after approval. A user who
  // already has one can only resubmit a requested revision for that same listing.
  const existingCreative = await db.creative.findUnique({ where: { userId: session.userId } });
  const revision = !assisted && existingCreative?.status === "FLAGGED" &&
    revisionOf(existingCreative) === formData.get("revisionOf") ? existingCreative : null;
  if (formData.has("revisionOf") && !revision) {
    return { error: "This application has changed or is already back in review. Refresh to check its status." };
  }
  if (existingCreative && !revision) {
    console.error("[enroll] rejected: account already has a linked application");
    return {
      error:
        "This account already has an application on file. If it's approved, edit it from My Account → My Profile; if it's still pending or was declined, email pcc@aneesatalks.com rather than submitting a second one.",
    };
  }

  // Multi-value fields
  const roles = formData.getAll("roles") as string[];
  const mediums = formData.getAll("mediums") as string[];
  const preferredProjectTypes = formData.getAll("preferredProjectTypes") as string[];
  const languagesCheck = formData.getAll("languagesCheck") as string[];
  const collaborationPreferences = (formData.getAll("collaborationPreferences") as string[])
    .map(shortExperienceLevel)
    .join(", ");
  formData.set("collaborationPreferences", collaborationPreferences);

  const rolesOtherRaw = (formData.get("rolesOther") as string) ?? "";
  const mediumsOtherRaw = (formData.get("mediumsOther") as string) ?? "";
  const allRoles = [...roles, ...rolesOtherRaw.split(",").map((r) => r.trim()).filter(Boolean)];
  const allMediums = [...mediums, ...mediumsOtherRaw.split(",").map((m) => m.trim()).filter(Boolean)];

  if (revision && (!allRoles.length || !allMediums.length ||
      Array.from({ length: 6 }, (_, i) => formData.get("consent" + i)).some(value => value !== "on"))) {
    return { error: "Choose a role and medium and confirm all six required statements before resubmitting." };
  }
  const covers = await readCovers(formData).catch(() => null);
  if (!covers) return { issue: "cover", error: coverError };
  for (const n of Object.keys(covers)) {
    if (!String(formData.get(`ws${n}Title`) ?? "").trim()) {
      return { issue: "cover", error: `Add a title for work sample ${n} or remove its cover.` };
    }
  }
  const workSamples = [1, 2, 3]
    .map((n) => {
      const roleSelect = formData.getAll(`ws${n}RoleSelect`) as string[];
      const roleOther = (formData.get(`ws${n}RoleOther`) as string) ?? "";
      return {
        ...(covers[n] && { cover: covers[n] }),
        title: formData.get(`ws${n}Title`) as string,
        medium: formData.get(`ws${n}Medium`) as string,
        year: formData.get(`ws${n}Year`) as string,
        role: [...roleSelect, roleOther.trim()].filter(Boolean).join(", "),
        link: ensureScheme(((formData.get(`ws${n}Link`) as string) ?? "").trim()),
      };
    })
    .filter((ws) => ws.title);

  const parsed = EnrollSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    // Field names only — never the values, which are the applicant's personal
    // details and have no business in a log.
    console.error(
      "[enroll] rejected: validation failed on",
      parsed.error.issues.map((i) => i.path.join(".") || "(root)").join(", ")
    );
    // Every problem, not just the first: fixing one and being told about the
    // next is what makes a form feel broken.
    const problems = [...new Set(parsed.error.issues.map((i) => i.message))];
    return { issue: "validation", error: problems.join(" ") };
  }

  const d = parsed.data;

  const slug = revision?.slug ?? await uniqueSlug(d.firstName, d.lastName);

  const rateRange = [d.rateCurrency, d.rateRangeAmount].filter(Boolean).join(" ") || undefined;

  // A skipped optional field arrives as "" from the form. Store it as absent
  // rather than an empty string, so nullish-coalescing fallbacks downstream
  // still fire — e.g. the profile page's `website ?? publicLink`, which an
  // empty-string website would shadow. Matters more now that most fields are
  // optional and applicants are expected to leave some blank.
  const opt = (v?: string) => {
    const trimmed = v?.trim();
    return trimmed ? trimmed : undefined;
  };
  const optUrl = (v?: string) => {
    const trimmed = opt(v);
    return trimmed ? ensureScheme(trimmed) : undefined;
  };

  let creativeId = "";
  try {
    const data = {
      slug,
      userId: session.userId,
      firstName: d.firstName,
      lastName: d.lastName,
      pronouns: opt(d.pronouns),
      email: d.email,
      phone: opt(d.phone),
      address: opt(d.address),
      location: opt(d.location),
      bio: d.bio,
      headshot: d.headshotLink,
      previousCollaborators: opt(d.previousCollaborators),
      unionMemberships: opt(d.unionMemberships),
      education: opt(d.education),
      pccGoals: opt(d.pccGoals),
      experienceLevel: shortExperienceLevel(d.experienceLevel),
      notableAchievements: opt(d.notableAchievements),
      website: optUrl(d.website),
      imdb: opt(d.imdb),
      instagram: opt(d.instagram),
      linkedin: opt(d.linkedin),
      vimeo: opt(d.vimeo),
      rateStructure: opt(d.rateStructure),
      rateRange,
      ratePublic: d.ratePublic === "yes",
      availability: opt(d.availability),
      travel: opt(d.travel),
      languages: [
        ...languagesCheck,
        ...(d.languages ? d.languages.split(",").map((l) => l.trim()).filter(Boolean) : []),
      ],
      specialSkills: opt(d.specialSkills),
      yearsExperience: opt(d.yearsExperience),
      completedProjects: opt(d.completedProjects),
      equipment: opt(d.equipment),
      collaborationPreferences: opt(d.collaborationPreferences),
      references: opt(d.references),
      additionalNotes: opt(d.additionalNotes),
      howHeard: opt(d.howHeard),
      referralName: opt(d.referralName),
      promoConsent: d.consentPromo === "on",
      roles: allRoles,
      mediums: allMediums,
      preferredProjectTypes,
      workSamples: workSamples.length > 0 ? workSamples : undefined,
    };
    if (revision) {
      const userId = session.userId;
      const draftVersion = String(formData.get("draftVersion") ?? "");
      const saved = await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        const draft = await tx.enrollmentDraft.findUnique({ where: { userId }, select: { updatedAt: true } });
        if ((draft?.updatedAt.toISOString() ?? "") !== draftVersion) return false;
        // Match status and version inside the write, including concurrent admin decisions.
        // Empty optional inputs clear the prior answer instead of silently restoring it.
        const fields = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value ?? null]));
        const changed = await tx.creative.updateMany({
          where: { id: revision.id, userId, status: "FLAGGED", updatedAt: revision.updatedAt },
          data: { ...fields, workSamples, status: "PENDING" },
        });
        if (changed.count !== 1) return false;
        await tx.creativeLocation.deleteMany({ where: { creativeId: revision.id } });
        if (locations.length) await tx.creativeLocation.createMany({
          data: locations.map((value, position) => ({ creativeId: revision.id, value, position })),
        });
        await tx.enrollmentDraft.deleteMany({ where: { userId } });
        return true;
      });
      if (!saved) return { error: "Your application changed. Reload your saved answers before resubmitting." };
      creativeId = revision.id;
    } else if (assisted) {
      const { actor, id, updatedAt, userId, email } = assisted;
      // Match autosave's lock order. A concurrent edit, duplicate or failed
      // audit write rolls back the entire operation, including draft removal.
      const created = await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
        if (await tx.creative.findFirst({
          where: { OR: [{ userId }, { email: { equals: email, mode: "insensitive" } }] },
          select: { id: true },
        })) return null;
        const removed = await tx.enrollmentDraft.deleteMany({
          where: { id, userId, updatedAt, user: { email } },
        });
        if (removed.count !== 1) return null;
        const row = await tx.creative.create({
          data: { ...data, status: "PENDING", locationEntries: {
            create: locations.map((value, position) => ({ value, position })),
          } },
          select: { id: true },
        });
        await tx.securityEvent.create({ data: { actor, operation: "submittedApplicationForApplicant", target: row.id } });
        return row;
      });
      if (!created) return { error: stale + " Check existing applications for this email." };
      creativeId = created.id;
    } else {
      const created = await db.creative.create({ data });
      creativeId = created.id;
    }
  } catch {
    // Previously this threw straight through, which surfaces to the applicant
    // as a submit that does nothing at all. Tell them plainly, and leave the
    // draft intact so nothing they typed is lost.
    console.error("[enroll] rejected: database write failed");
    if (assisted) return { error: "Submission failed. Refresh Application progress and check the draft before retrying." };
    return {
      issue: "database",
      error:
        "Something went wrong saving your application on our side — nothing you typed has been lost. Please try again in a moment, and email pcc@aneesatalks.com if it keeps happening.",
    };
  }

  if (!assisted && !revision) {
    try {
      const locationsSaved = await saveCreativeLocations(creativeId, locations);
      if (!locationsSaved) await db.creative.update({ where: { id: creativeId }, data: { location: locations.join(" · ") || null } });
    } catch (error) { console.error("[enroll] could not save secondary locations", error); }
  }

  await sendEnrollmentNotification({
    ...(revision && { resubmitted: true }),
    firstName: d.firstName,
    lastName: d.lastName,
    email: d.email,
    bio: d.bio,
    // Whichever link the applicant gave — the portfolio URL is optional now, so
    // fall back to the other profile links before showing nothing.
    portfolioLink: opt(d.website) ?? opt(d.instagram) ?? opt(d.imdb) ?? opt(d.vimeo) ?? opt(d.linkedin),
    location: opt(d.location),
    roles: allRoles,
    experienceLevel: shortExperienceLevel(d.experienceLevel),
  }).catch(console.error);

  // The application is filed, so any saved draft is spent.
  if (!assisted && !revision) {
    await db.enrollmentDraft.deleteMany({
      where: { userId: session.userId, user: { creative: { status: "PENDING" } } },
    }).catch(console.error);
  }

  // Saved. The caller redirects — doing it here would throw through the
  // wrapper's catch and be reported to the applicant as a failure.
  return { creativeId };
}
