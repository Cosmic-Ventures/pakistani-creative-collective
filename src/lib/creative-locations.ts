import { randomUUID } from "node:crypto";
import { db } from "./db";
import { isMissingSchemaError } from "./db-availability";

export type CreativeWithLegacyLocation = { id: string; location: string | null };

function legacyLocations(value: string | null): string[] {
  return value?.split(/\s+·\s+/).map((x) => x.trim()).filter(Boolean) ?? [];
}

/** Read canonical location rows, falling back to the pre-migration location field. */
export async function getCreativeLocationMap(creatives: CreativeWithLegacyLocation[]) {
  const result = new Map<string, string[]>(creatives.map((c) => [c.id, legacyLocations(c.location)]));
  if (!creatives.length) return result;
  try {
    const rows = await db.creativeLocation.findMany({
      where: { creativeId: { in: creatives.map((c) => c.id) } },
      orderBy: [{ creativeId: "asc" }, { position: "asc" }],
      select: { creativeId: true, value: true },
    });
    const seen = new Set<string>();
    for (const row of rows) {
      if (!seen.has(row.creativeId)) { result.set(row.creativeId, []); seen.add(row.creativeId); }
      result.set(row.creativeId, [...(result.get(row.creativeId) ?? []), row.value]);
    }
  } catch (error) {
    if (!isMissingSchemaError(error)) throw error;
  }
  return result;
}

/** Replace a creative's location set; false means the feature migration is pending. */
export async function saveCreativeLocations(creativeId: string, values: string[]): Promise<boolean> {
  try {
    await db.$transaction(async (tx) => {
      await tx.creativeLocation.deleteMany({ where: { creativeId } });
      if (values.length) await tx.creativeLocation.createMany({
        data: values.map((value, position) => ({ id: randomUUID(), creativeId, value, position })),
      });
    });
    return true;
  } catch (error) {
    if (isMissingSchemaError(error)) return false;
    throw error;
  }
}

/**
 * Validate a submitted location set. New entries must be canonical "City, Country"
 * picks from the catalog, but a value the creative *already has stored* (legacy
 * free text like "NJ/NYC" or "TX" that the migration backfill kept as-is) is allowed
 * to pass through unchanged — otherwise saving any unrelated profile edit fails
 * until the member removes their old location.
 */
export function locationsError(values: string[], existing: string[]): string | null {
  if (values.length > 3) return "Choose up to three city and country locations.";
  const keep = new Set(existing);
  if (values.some((x) => x.length > 160 || (!x.includes(",") && !keep.has(x)))) return "Choose up to three city and country locations.";
  return null;
}
