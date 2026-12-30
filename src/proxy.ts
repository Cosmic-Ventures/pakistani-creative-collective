import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, resolveSessionUser, verifySessionToken } from "@/lib/session";
import { canBrowseSite, gateEnabled, isPrelaunchAllowed, isSubscribePath } from "@/lib/site-gate";
import { trialActive } from "@/lib/trial-access";

// Routes that require *a* signed-in user. Which role they need is decided
// server-side, against the database, by the page or action itself.
const SIGNED_IN_ROUTES = ["/admin", "/account", "/enroll", "/join"];

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  // Every `next` we hand out must carry the query string, not just the path. A
  // password-reset link is `/auth/reset?token=…`; storing only the pathname sent
  // the user back from the gate with no token and an "expired link" message.
  const returnTo = `${pathname}${search}`;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const identity = await verifySessionToken(token);

  if (gateEnabled() && !isPrelaunchAllowed(pathname)) {
    // Approval can change while a login cookie is still valid. Check it live.
    const session = identity && (identity.role === "ADMIN" || trialActive())
      ? await resolveSessionUser(identity)
      : null;

    const restricted = isSubscribePath(pathname) || pathname === "/admin"
      || pathname.startsWith("/admin/") || pathname.startsWith("/api/admin/");
    if (!canBrowseSite(session) || (restricted && session?.role !== "ADMIN")) {
      return NextResponse.redirect(new URL("/enroll", req.url));
    }
  }

  // Let the enrollment action return an expired-session message in place.
  // Redirecting the POST would navigate away from unsaved answers.
  if (pathname === "/enroll" && req.method === "POST") return NextResponse.next();

  if (SIGNED_IN_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`)) && !identity) {
    return NextResponse.redirect(new URL("/auth/signin?next=" + encodeURIComponent(returnTo), req.url));
  }

  return NextResponse.next();
}

export const config = {
  // Everything except Next's own assets, the brand images and the Stripe webhook, which is a
  // machine-to-machine POST that must never be redirected to a password page.
  matcher: [
    "/((?!_next/static|_next/image|api/webhooks|brand/|favicon.ico|icon.png|apple-icon.png|robots.txt|sitemap.xml).*)",
  ],
};
