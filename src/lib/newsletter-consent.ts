import { createHmac, timingSafeEqual } from "node:crypto";

function signature(userId: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET is required for newsletter preference links");
  return createHmac("sha256", secret).update(userId).digest("base64url");
}

export function newsletterToken(userId: string): string {
  return `${Buffer.from(userId).toString("base64url")}.${signature(userId)}`;
}

export function verifyNewsletterToken(token: string): string | null {
  const [encodedId, supplied] = token.split(".");
  if (!encodedId || !supplied) return null;
  let id: string;
  try { id = Buffer.from(encodedId, "base64url").toString("utf8"); } catch { return null; }
  const expected = Buffer.from(signature(id));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual) ? id : null;
}
