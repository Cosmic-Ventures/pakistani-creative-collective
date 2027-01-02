import { createHmac } from "node:crypto";
import { escapeHtml, signOff } from "./email-render";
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
      from: "The PCC Team <noreply@aneesatalks.com>", to, subject,
      text: text + "\n\n— The PCC Team 🇵🇰",
      html: `<div style="font:16px/1.6 sans-serif">${escapeHtml(text)}${signOff()}</div>`,
    });
    return !error;
  } catch {
    return false;
  }
}

export async function notifyLockout(email: string) {
  if (!await securityMail(email, "Sign-in to the PCC is paused for 15 minutes",
    "After several unsuccessful attempts, we paused sign-in for 15 minutes. If you didn’t try to sign in, reset your password on the PCC website and email pcc@aneesatalks.com right away.")) {
    console.warn("PCC lockout notification unavailable");
  }
}
