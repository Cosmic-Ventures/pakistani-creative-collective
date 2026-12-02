"use server";

import { redirect } from "next/navigation";
import { db } from "./db";
import { verifyNewsletterToken } from "./newsletter-consent";

export async function unsubscribeFromNewsletter(formData: FormData): Promise<void> {
  const id = verifyNewsletterToken(String(formData.get("token") ?? ""));
  if (id) await db.newsletterSubscription.updateMany({ where: { userId: id }, data: { optedIn: false } });
  redirect("/newsletter/unsubscribe?done=1");
}
