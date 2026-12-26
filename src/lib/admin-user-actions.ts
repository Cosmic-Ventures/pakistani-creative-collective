"use server";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { requireAdmin } from "./session";

export async function updateUserAccount(formData: FormData): Promise<void> {
  await requireAdmin("updateUserAccount");
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!id || name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  await db.user.update({ where: { id }, data: { name, email } });
  if (formData.has("newsletterPrefsAvailable")) {
    if (formData.get("newsletterConsent") === "on") {
      await db.newsletterSubscription.upsert({ where: { userId: id }, create: { userId: id, optedIn: true }, update: { optedIn: true } });
    } else {
      await db.newsletterSubscription.updateMany({ where: { userId: id }, data: { optedIn: false } });
    }
  }
  revalidatePath(`/admin/users/${id}`);
  revalidatePath("/admin/users");
}
