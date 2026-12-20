/** True until the site fully launches. */
export function gateEnabled(): boolean {
  return process.env.PUBLIC_LAUNCH !== "true";
}

/**
 * Open to anyone, admin or not: the home and About pages and the application flow.
 * `/auth` and `/join` are here because /enroll requires a signed-in session
 * (it redirects to /auth/signin itself) — without them nobody could ever
 * reach the form. `/account` is deliberately NOT here: it's the full member
 * dashboard (subscribe, bookmarks, profile, support), not "the application."
 */
// `/newsletter/unsubscribe` must work signed-out and during the curtain: it is
// reached from an emailed link, and an unsubscribe that demands a login is both
// broken and a CAN-SPAM problem.
const PUBLIC_PATHS = ["/", "/about", "/enroll", "/join", "/auth", "/privacy", "/terms", "/newsletter/unsubscribe", "/api/locations"];

function matches(list: string[], pathname: string): boolean {
  return list.some((p) => pathname === p || (p !== "/" && pathname.startsWith(`${p}/`)));
}

export function isPrelaunchAllowed(pathname: string): boolean {
  return matches(PUBLIC_PATHS, pathname);
}

export function canBrowseSite(session: { role: string; previewMember?: boolean } | null): boolean {
  return !gateEnabled() || session?.role === "ADMIN" || session?.previewMember === true;
}

export function isSubscribePath(pathname: string): boolean {
  return pathname === "/subscribe" || pathname.startsWith("/subscribe/");
}
