export const STEPS = [
  "Personal / Basic Info",
  "Skills & Experience",
  "Work Samples / Portfolio",
  "Additional Questions",
  "Review & Submit",
];

export const fields = {
  firstName: "First name", lastName: "Last name", email: "Email",
  headshotLink: "Headshot", bio: "Bio", roles: "Professional role",
  mediums: "Medium", experienceLevel: "Experience level", consents: "Consent boxes",
};

export const issues = {
  blocked: "Review stopped by required fields",
  locations: "City selection rejected",
  cover: "Work sample cover or title rejected",
  validation: "Submission failed validation",
  session: "Sign-in expired",
  database: "Application could not be stored",
  server: "Unexpected submission error",
  connection: "Submission request failed",
  save: "Draft save interrupted",
};
export type Issue = keyof typeof issues;

export function labels(value: unknown) {
  return Array.isArray(value) ? [...new Set(value.filter(
    (key): key is keyof typeof fields => typeof key === "string" && Object.hasOwn(fields, key)
  ))].map(key => fields[key]).join(", ") : "";
}

export function stepIndex(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < STEPS.length
    ? value : null;
}
