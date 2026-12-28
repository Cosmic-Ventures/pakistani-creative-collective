import { createHmac } from "node:crypto";
import { Resend } from "resend";
import { db } from "./db";
import { isMissingSchemaError } from "./db-availability";

export function securityKey(context: string) {
  const key = process.env.SESSION_SECRET;
  if (!key) throw new Error("Missing session configuration");
  return createHmac("sha256", key).update(context).digest();
}

export function passwordStamp(hash: string) {
  return securityKey("password-version:" + hash).toString("hex");
}

export async function logSecurity(actor: string, operation: string, target?: string) {
  try {
    await db.securityEvent.create({ data: { actor, operation, target } });
  } catch (error) {
    if (isMissingSchemaError(error)) throw new Error("Security logging requires the database update.");
    throw error;
  }
}

// Keep authentication codes out of the shared admin email history.
export async function securityMail(to: string, subject: string, text: string) {
  if (!process.env.RESEND_API_KEY) return false;
  try {
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: "PCC <noreply@aneesatalks.com>", to, subject, text,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function notifyLockout(email: string) {
  if (!await securityMail(email, "PCC sign-in temporarily locked",
    "Repeated unsuccessful sign-ins triggered a 15-minute lock. If this was not you, reset your password directly on PCC and contact PCC support.")) {
    console.warn("PCC lockout notification unavailable");
  }
}
