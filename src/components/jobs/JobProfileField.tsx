import Link from "next/link";
import { db } from "@/lib/db";
import { jobProfileSelect } from "@/lib/jobs";
import { jobField } from "./job-styles";

export default async function JobProfileField({
  userId,
  accountName,
  applying = false,
}: {
  userId: string;
  accountName?: string | null;
  applying?: boolean;
}) {
  const profile = await db.creative.findUnique({ where: { userId }, select: jobProfileSelect });
  const approved = profile?.status === "APPROVED" ? profile : null;
  const name = approved ? `${approved.firstName} ${approved.lastName}`.trim() : accountName?.trim();

  return name ? (
    <div className="rounded-xl bg-brand-green/5 px-4 py-3 text-sm text-brand-green">
      <p className="font-semibold">{applying ? "Profile shared with the hiring member" : "Name shown to members"}</p>
      {approved ? <Link href={`/directory/${approved.slug}`} className="underline underline-offset-4">{name}</Link> : <p>{name}</p>}
      {applying && !approved && <p className="mt-1 text-brand-brown/70">Your application will use your PCC account name.</p>}
    </div>
  ) : (
    <label className="block space-y-1 text-sm font-semibold">
      <span>Display name</span>
      <input className={jobField} name="displayName" required maxLength={120} autoComplete="name" />
    </label>
  );
}
