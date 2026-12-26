"use server";

import { getSession } from "./session";
import { recordActivity } from "./member-activity";

export async function recordView(view: "directory" | "profiles") {
  if (view !== "directory" && view !== "profiles") return;
  const session = await getSession();
  if (session) await recordActivity(session.userId, session.role, view);
}
