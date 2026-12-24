"use server";

import { sampleCover, coverError } from "./sample-cover";

import { revalidatePath } from "next/cache";
import { db } from "./db";
import { getSession } from "./session";
import { saveCreativeLocations, getCreativeLocationMap, locationsError } from "./creative-locations";

export async function getOwnCreative() {
  const session = await getSession();
  if (!session) return null;
  return db.creative.findFirst({ where: { userId: session.userId } });
}

export type UpdateProfileResult = { error: string } | { success: true };

export async function updateOwnProfile(
  _prev: UpdateProfileResult | null,
  formData: FormData
): Promise<UpdateProfileResult> {
  const session = await getSession();
  if (!session) return { error: "You've been signed out — sign in again to save changes." };

  const creative = await db.creative.findFirst({ where: { userId: session.userId } });
  if (!creative) return { error: "No linked profile to edit." };

  const bio = (formData.get("bio") as string) ?? "";
  if (bio.trim().length === 0) return { error: "Bio can't be empty." };

  // Headshot field submits the existing value untouched unless a new file was
  // picked, so an empty string here means "no photo on file", not "clear it".
  const headshot = (formData.get("headshot") as string) || null;
  let locations: string[];
  try {
    const raw = JSON.parse(String(formData.get("locations") ?? "[]"));
    if (!Array.isArray(raw)) throw new Error("invalid");
    locations = [...new Set(raw.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean))];
  } catch { return { error: "Choose your locations from the city and country list." }; }
  const existingLocations = (await getCreativeLocationMap([{ id: creative.id, location: creative.location }])).get(creative.id) ?? [];
  const locError = locationsError(locations, existingLocations);
  if (locError) return { error: locError };
  const samples = Array.isArray(creative.workSamples) ? creative.workSamples : [];
  let changed = false;
  for (const [index, item] of samples.entries()) {
    const key = `ws${index + 1}`;
    if (!item || typeof item !== "object" || Array.isArray(item) || !formData.has(key + "Cover")) continue;
    if (formData.get(key + "Title") !== (item.title ?? "")) {
      return { error: "Your work samples changed. Refresh before saving a cover." };
    }
    const current = typeof item.cover === "string" ? item.cover : undefined;
    try {
      const cover = await sampleCover(formData.get(key + "Cover"), current);
      if (cover === current) continue;
      changed = true;
      if (cover) item.cover = cover;
      else delete item.cover;
    } catch {
      return { error: coverError };
    }
  }
  const locationsSaved = await saveCreativeLocations(creative.id, locations);

  await db.creative.update({
    where: { id: creative.id },
    data: {
      ...(changed && { workSamples: samples }),
      headshot,
      pronouns: (formData.get("pronouns") as string) || null,
      location: (locationsSaved ? locations[0] : locations.join(" · ")) || null,
      bio,
      notableAchievements: (formData.get("notableAchievements") as string) || null,
      previousCollaborators: (formData.get("previousCollaborators") as string) || null,
      availability: (formData.get("availability") as string) || null,
      website: (formData.get("website") as string) || null,
      imdb: (formData.get("imdb") as string) || null,
      instagram: (formData.get("instagram") as string) || null,
      linkedin: (formData.get("linkedin") as string) || null,
      vimeo: (formData.get("vimeo") as string) || null,
    },
  });

  revalidatePath("/account");
  revalidatePath(`/directory/${creative.slug}`);
  return { success: true };
}

export async function saveProfileTags(
  _previous: UpdateProfileResult | null,
  form: FormData
): Promise<UpdateProfileResult> {
  const session = await getSession();
  if (!session) return { error: "Sign in again to save your tags." };

  const roles: string[] = [];
  const seen = new Set<string>();
  for (const value of form.getAll("roles")) {
    if (typeof value !== "string" || !value.trim() || value.trim().length > 100 || /[,\r\n]/.test(value)) {
      return { error: "Use one role per tag, up to 100 characters, without commas." };
    }
    const role = value.trim();
    const key = role.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      roles.push(role);
    }
  }
  if (!roles.length) return { error: "Keep at least one role tag." };

  // userId is unique. Check ownership and approval in the write itself.
  const { count } = await db.creative.updateMany({
    where: { userId: session.userId, status: "APPROVED" },
    data: { roles },
  });
  if (!count) return { error: "You need an approved profile linked to this account." };

  revalidatePath("/account");
  revalidatePath("/directory", "layout");
  return { success: true };
}
