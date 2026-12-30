"use client";

import { useActionState } from "react";
import { submitDraftAsAdmin } from "@/lib/enroll-action";

export function SubmitDraft({ id, version, email }: { id: string; version: string; email: string }) {
  const [error, action, pending] = useActionState(submitDraftAsAdmin, "");
  return <details className="pt-2">
    <summary className="cursor-pointer font-semibold text-brand-mint">Submit on applicant’s behalf</summary>
    <form action={action} className="mt-3 space-y-3 rounded-lg bg-stone-950 p-4">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <p>This files the saved answers for review and sends the usual confirmation email.
        The applicant’s consent choices stay unchanged. This does not approve or publish a profile.</p>
      <label className="flex items-start gap-2">
        <input className="mt-1" type="checkbox" name="confirmed" required />
        <span>{email} asked me to submit this saved application.</span>
      </label>
      {error && <p role="alert" className="text-amber-300">{error}</p>}
      <button disabled={pending} className="rounded-full bg-brand-mint px-4 py-2 font-semibold text-brand-brown disabled:opacity-50">
        {pending ? "Submitting…" : "Submit for review"}
      </button>
    </form>
  </details>;
}
