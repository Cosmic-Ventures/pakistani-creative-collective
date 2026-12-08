/** Complimentary preview access ends when public memberships open. */
export const TRIAL_STARTS_AT = new Date(process.env.PRIVATE_PREVIEW_STARTS_AT ?? "2026-12-09T15:00:00Z"); // 10:00 a.m. Eastern

export function trialActive(now: Date = new Date()): boolean {
  return process.env.PUBLIC_LAUNCH !== "true"
    && process.env.PRIVATE_PREVIEW_DISABLED !== "true"
    && now >= TRIAL_STARTS_AT;
}
