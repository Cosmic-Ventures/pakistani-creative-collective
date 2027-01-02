import type { Creative } from "@prisma/client";
import { ALL_ROLES, CURRENCIES, LANGUAGES, MEDIUMS } from "./enroll-constants";
import { EXPERIENCE_LEVELS, shortExperienceLevel } from "./experience-levels";

// Bind a browser draft to one review round, including the listing it belongs to.
export function revisionOf(c: Pick<Creative, "id" | "updatedAt">) {
  return c.id + ":" + c.updatedAt.toISOString();
}

function split(items: string[], choices: string[]) {
  return {
    selected: items.filter(item => choices.includes(item)),
    other: items.filter(item => !choices.includes(item)).join(", "),
  };
}

function level(value: string) {
  return EXPERIENCE_LEVELS.find(label => shortExperienceLevel(label) === value) ?? value;
}

function isoDate(value: string) {
  const date = Date.parse(value + " UTC");
  return Number.isFinite(date) ? new Date(date).toISOString().slice(0, 10) : "";
}

// Reverse the enrollment form's storage transformations. Never pass an entire
// Creative to the client: it includes private moderation and admin fields.
export function applicationAnswers(c: Creative, locations: string[]) {
  const values: Record<string, string> = {};
  for (const key of [
    "firstName", "lastName", "email", "phone", "pronouns", "address", "bio",
    "previousCollaborators", "unionMemberships", "education", "pccGoals",
    "notableAchievements", "website", "imdb", "instagram", "linkedin", "vimeo",
    "rateStructure", "travel", "specialSkills", "yearsExperience", "completedProjects",
    "equipment", "references", "additionalNotes", "howHeard", "referralName",
  ] as const) values[key] = c[key] ?? "";

  const roles = split(c.roles, ALL_ROLES);
  const mediums = split(c.mediums, MEDIUMS);
  const languages = split(c.languages, LANGUAGES);
  const [currency, ...amount] = (c.rateRange ?? "").split(" ");
  Object.assign(values, {
    rolesOther: roles.other, mediumsOther: mediums.other, languages: languages.other,
    experienceLevel: level(c.experienceLevel ?? ""), headshotLink: c.headshot ?? "",
    ratePublic: c.ratePublic ? "yes" : "no",
    rateCurrency: CURRENCIES.includes(currency) ? currency : "USD",
    rateRangeAmount: CURRENCIES.includes(currency) ? amount.join(" ") : c.rateRange ?? "",
  });

  const wsRoles: Record<number, string[]> = {};
  const wsRoleOther: Record<number, string> = {};
  if (Array.isArray(c.workSamples)) c.workSamples.slice(0, 3).forEach((sample, index) => {
    if (!sample || typeof sample !== "object" || Array.isArray(sample)) return;
    const n = index + 1;
    for (const key of ["title", "year", "medium", "cover", "link"]) {
      values[`ws${n}${key[0].toUpperCase()}${key.slice(1)}`] = String(sample[key] ?? "");
    }
    const parts = split(String(sample.role ?? "").split(/,\s*/).filter(Boolean), ALL_ROLES);
    wsRoles[n] = parts.selected;
    wsRoleOther[n] = parts.other;
  });
  const availabilityRanges = (c.availability ?? "").split("; ").flatMap(range => {
    const [start, end] = range.split(" – ").map(isoDate);
    return start && end ? [{ start, end }] : [];
  });
  return {
    values, roles: roles.selected, mediums: mediums.selected, languagesCheck: languages.selected,
    preferredProjectTypes: c.preferredProjectTypes, locations, wsRoles, wsRoleOther,
    availabilityRanges, promoConsent: c.promoConsent,
    collaborationPreferences: c.collaborationPreferences?.split(", ").map(level) ?? [],
  };
}
