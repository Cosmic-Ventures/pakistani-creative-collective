import { flagCreativeForReview } from "@/lib/admin-actions";

export default function RequestChanges({ id, linked }: { id: string; linked: boolean }) {
  if (!linked) return (
    <p className="mb-4 text-amber-300 text-sm">No linked account. Contact this applicant directly for changes.</p>
  );

  return (
    <details className="mb-4">
      <summary className="text-sm text-amber-300 cursor-pointer">Request changes from applicant</summary>
      <form
        action={async (formData: FormData) => {
          "use server";
          const note = String(formData.get("note") ?? "").trim();
          if (note) await flagCreativeForReview(id, note);
        }}
        className="mt-3 flex flex-wrap items-end gap-2"
      >
        <label className="flex-1 min-w-0 text-xs text-stone-300">
          The applicant will see this note by email and on their application.
          <textarea name="note" required rows={3} maxLength={4000}
            placeholder="What needs to change before this can be approved?"
            className="mt-2 block w-full bg-stone-950 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-200" />
        </label>
        <button className="text-xs bg-orange-800/60 hover:bg-orange-700/60 border border-orange-700/40 text-orange-200 px-3 py-2 rounded-lg">
          Request changes &amp; email
        </button>
      </form>
    </details>
  );
}
