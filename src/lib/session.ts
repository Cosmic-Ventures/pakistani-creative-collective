import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";
import { db } from "./db";
import { trialActive } from "./trial-access";

export const SESSION_COOKIE = "pcc_session";

// Resolved lazily rather than at module load, so a missing secret surfaces as a
// clear runtime error instead of breaking the build.
//
// In production a missing SESSION_SECRET is fatal: falling back to a value
// committed to this repository would make every session token forgeable by
// anyone who can read the source, and it would fail silently — the site would
// look perfectly healthy. Dev keeps a fixed fallback so a fresh clone runs.
let cachedKey: Uint8Array | null = null;
function sessionKey(): Uint8Array {
  if (cachedKey) return cachedKey;
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "SESSION_SECRET is not set. Refusing to sign sessions with the development fallback."
      );
    }
    cachedKey = new TextEncoder().encode("dev-secret-change-in-production-32chars!!");
    return cachedKey;
  }
  cachedKey = new TextEncoder().encode(secret);
  return cachedKey;
}

type SessionPayload = {
  userId: string;
  email: string;
  role: UserRole;
  name?: string | null;
  /** True when PAID is only the founding-member trial, not a real subscription. */
  trial?: boolean;
  previewMember?: boolean;
};

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT(payload as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(sessionKey());

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

// The JWT only proves identity; role comes fresh from the DB so changes made
// outside the login flow (Stripe webhook flipping PAID/UNPAID, admin
// promotions, cancellations) apply immediately instead of after re-login.
// Cookie mutation is not allowed during server-component render, so the
// stale cookie is left alone — reading the DB here makes it not matter.
// The auth pages check the same database-backed session before redirecting.
// cache() memoizes per request: layout + page + actions share one query.
export const getSession = cache(async (): Promise<SessionPayload | null> => {
  const identity = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  return identity ? resolveSessionUser(identity) : null;
});

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  const key = sessionKey();
  try {
    const { payload } = await jwtVerify(token, key);
    if (typeof payload.userId !== "string") return null;
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function resolveSessionUser(jwt: SessionPayload): Promise<SessionPayload | null> {
  try {
    const user = await db.user.findUnique({
      where: { id: jwt.userId },
      select: { role: true, name: true, creative: { select: { status: true } } },
    });
    if (!user) {
      // Valid cookie, no account: deleted user, or a token minted against a
      // different database. Worth a line — it is indistinguishable from a
      // healthy signed-out visitor in the rendered page, so without this the
      // only symptom is a member insisting they can't sign in.
      console.error(`[session] valid token for a user that no longer exists: ${jwt.userId}`);
      return null;
    }
    const previewMember = user.creative?.status === "APPROVED" && trialActive();
    const trial = previewMember && user.role === "UNPAID";
    return {
      userId: jwt.userId,
      email: jwt.email,
      role: trial ? "PAID" : user.role,
      name: user.name ?? jwt.name,
      ...(previewMember ? { previewMember: true } : {}),
      ...(trial ? { trial: true } : {}),
    };
  } catch (error) {
    // Previously this shared a bare `catch { return null }` with the signature
    // check, so a database problem was indistinguishable from being logged out —
    // it signed everyone out silently and produced no 5xx, meaning it left no
    // trace in the logs at all. Still fails closed (authorization must not open
    // up when the database is unreachable), but it says so now.
    console.error("[session] could not resolve the session — database unreachable?", error);
    return null;
  }
}

/**
 * Authorization gate for anything only an admin may do.
 *
 * Every admin Server Action calls this. They are ordinary POST endpoints, so
 * being rendered on a protected route is not by itself protection — and the
 * routing guard in `proxy.ts` only controls which pages are reachable.
 */
export async function requireAdmin(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session || session.role !== "ADMIN") {
    throw new Error("Not authorized.");
  }
  return session;
}

/** Same, for anything gated on a paid membership. */
export async function requireMember(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session || (session.role !== "PAID" && session.role !== "ADMIN")) {
    throw new Error("Not authorized.");
  }
  return session;
}

export async function deleteSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
