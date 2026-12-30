import { z } from "zod";

const strings = z.array(z.string().trim().min(1));
const snapshot = z.object({
  values: z.record(z.string(), z.string()),
  consents: z.array(z.literal(true)).length(6),
  promoConsent: z.boolean().default(false),
  roles: strings, mediums: strings, locations: strings.max(3).optional(),
  preferredProjectTypes: strings.default([]),
  languagesCheck: strings.default([]),
  collaborationPreferences: strings.default([]),
  wsRoles: z.record(z.string(), strings).default({}),
  wsRoleOther: z.record(z.string(), z.string()).default({}),
  availabilityRanges: z.array(z.object({ start: z.string(), end: z.string() })).default([]),
});

function date(value: string) {
  return new Date(value + "T00:00:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
  });
}

// Only the stored snapshot can supply answers. Ignore client checklist and diagnostic metadata.
export function draftSubmission(data: unknown, email: string) {
  const parsed = snapshot.safeParse(data);
  if (!parsed.success) return { error: "Ask the applicant to complete all six consents and save their form again." };
  const d = parsed.data;
  const v = d.values;
  if (v.email?.trim().toLowerCase() !== email.trim().toLowerCase()) {
    return { error: "The application email must match the account. Ask the applicant to check it." };
  }
  if (![v.firstName, v.lastName, v.headshotLink, v.experienceLevel].every(value => value?.trim()) ||
      (!d.roles.length && !v.rolesOther?.replaceAll(",", "").trim()) ||
      (!d.mediums.length && !v.mediumsOther?.replaceAll(",", "").trim())) {
    return { error: "Required personal details, roles, medium, headshot or experience are missing." };
  }
  if (!v.bio || v.bio.trim().length < 100) return { error: "The bio needs at least 100 characters." };
  const form = new FormData();
  for (const [key, value] of Object.entries(v)) {
    if (!/^(consent|draftOwner|roles$|mediums$|preferredProjectTypes|languagesCheck|collaborationPreferences|ws\dRole)/.test(key)) {
      form.set(key, value);
    }
  }
  for (const key of ["roles", "mediums", "preferredProjectTypes", "languagesCheck", "collaborationPreferences"] as const) {
    for (const choice of d[key]) form.append(key, choice);
  }
  for (const n of [1, 2, 3]) {
    const roles = d.wsRoles[n] ?? [];
    const other = d.wsRoleOther[n] ?? "";
    if (!v[`ws${n}Title`]?.trim() && (roles.length || other.trim() ||
      ["Link", "Year", "Medium", "Cover"].some(key => v[`ws${n}${key}`]?.trim()))) {
      return { error: `Ask the applicant to finish work sample ${n} or remove it.` };
    }
    for (const role of roles) form.append(`ws${n}RoleSelect`, role);
    form.set(`ws${n}RoleOther`, other);
  }
  const ranges = d.availabilityRanges.filter(r => r.start || r.end);
  if (ranges.some(r => !z.iso.date().safeParse(r.start).success || !z.iso.date().safeParse(r.end).success || r.end < r.start)) {
    return { error: "Ask the applicant to finish their availability dates." };
  }
  form.set("availability", ranges.map(r => `${date(r.start)} – ${date(r.end)}`).join("; "));
  form.set("locations", JSON.stringify(d.locations ?? (v.location ? [v.location] : [])));
  if (d.promoConsent) form.set("consentPromo", "on");
  return { form };
}
