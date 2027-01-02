import { randomInt, randomUUID } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import { Secret, TOTP } from "otpauth";
import { cookies } from "next/headers";
import { db } from "./db";
import { isMissingSchemaError } from "./db-availability";
import { logSecurity, notifyLockout, passwordStamp, securityKey, securityMail } from "./security";

const cookie = "pcc_admin_challenge";
const header = { alg: "dir", enc: "A256GCM" };
const challengeKey = () => securityKey("admin-challenge-v1");

export async function beginAdminLogin(user: { id: string; email: string; passwordHash: string }, next: string) {
  let factor;
  try {
    factor = await db.adminFactor.findUnique({ where: { userId: user.id } });
  } catch (error) {
    if (isMissingSchemaError(error)) return "Admin access requires the security database update.";
    throw error;
  }
  const seed = factor ? null : new Secret({ size: 20 }).base32;
  const code = seed ? String(randomInt(100000, 1000000)) : null;
  if (code && !await securityMail(user.email, "Finish setting up admin access to the PCC",
    `Enter ${code} to finish setting up your authenticator for the PCC. It expires in five minutes. Never share it. If you did not start setup, reset your password immediately.`)) {
    return "Could not send the setup code. Please contact PCC support.";
  }
  const token = await new EncryptJWT({ seed, code, next, stamp: passwordStamp(user.passwordHash), email: user.email })
    .setProtectedHeader(header).setSubject(user.id).setExpirationTime("5m").encrypt(challengeKey());
  (await cookies()).set(cookie, token, { httpOnly: true, secure: process.env.NODE_ENV === "production",
    sameSite: "strict", maxAge: 300, path: "/auth" });
  return null;
}

export async function readChallenge() {
  const token = (await cookies()).get(cookie)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, challengeKey());
    if (!payload.sub) return null;
    return { userId: payload.sub, seed: typeof payload.seed === "string" ? payload.seed : null,
      email: payload.email, stamp: payload.stamp, code: payload.code, next: payload.next };
  } catch {
    return null;
  }
}

export async function completeAdminLogin(token: string, emailCode: string) {
  const pending = await readChallenge();
  if (!pending) return null;
  const { userId } = pending;
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.role !== "ADMIN" || user.email !== pending.email ||
      passwordStamp(user.passwordHash) !== pending.stamp ||
      (user.lockedUntil && user.lockedUntil > new Date())) return null;

  const factor = await db.adminFactor.findUnique({ where: { userId } }).catch(error => {
    if (isMissingSchemaError(error)) throw new Error("Admin verification is unavailable");
    throw error;
  });
  if (!!factor === !!pending.seed) return null;
  const key = securityKey("admin-factor-v1:" + userId);
  const seed = factor ? (await jwtDecrypt(factor.encryptedSeed, key)).payload.seed : pending.seed;
  if (typeof seed !== "string") return null;
  const now = Date.now();
  const delta = new TOTP({ secret: seed }).validate({ token, timestamp: now, window: 1 });
  if (delta === null || (pending.seed && emailCode !== pending.code)) {
    const updated = await db.user.update({ where: { id: userId }, data: { failedLoginAttempts: { increment: 1 } } });
    if (updated.failedLoginAttempts >= 10) {
      await db.user.update({ where: { id: userId }, data: { lockedUntil: new Date(now + 900000) } });
      await notifyLockout(user.email);
    }
    await logSecurity(userId, "Admin verification failed");
    return null;
  }
  const lastStep = Math.floor(now / 30000) + delta;
  const sessionId = randomUUID();
  const data = { sessionId, lastStep, activeAt: new Date(now) };
  if (factor) {
    const result = await db.adminFactor.updateMany({
      where: { userId, lastStep: { lt: lastStep }, encryptedSeed: factor.encryptedSeed }, data,
    });
    if (!result.count) return null;
  } else {
    const encryptedSeed = await new EncryptJWT({ seed }).setProtectedHeader(header).encrypt(key);
    await db.adminFactor.create({ data: { userId, encryptedSeed, ...data } });
  }
  await db.user.update({ where: { id: userId }, data: { failedLoginAttempts: 0, lockedUntil: null } });
  await logSecurity(userId, factor ? "Admin sign-in" : "Authenticator enrolled");
  (await cookies()).set(cookie, "", { path: "/auth", maxAge: 0 });
  if (!await securityMail(user.email, "New admin sign-in on the PCC", "We detected a new sign-in to your admin account on the PCC. If this wasn’t you, reset your password and email pcc@aneesatalks.com immediately.")) {
    console.warn("Admin sign-in alert could not be delivered");
  }
  return { user, sessionId, next: pending.next };
}
