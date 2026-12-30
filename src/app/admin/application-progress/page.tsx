import { SubmitDraft } from "./SubmitDraft";
import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { issues, labels, stepIndex, STEPS, type Issue } from "@/lib/enrollment-progress";

type Progress = {
  id: string;
  name: string | null;
  email: string;
  updatedAt: Date;
  step: unknown;
  missing: unknown;
  consented: boolean;
  matches: boolean;
  incident: { issue?: Issue; fields?: unknown; at?: string; step?: number } | null;
};

function stepName(value: unknown) {
  const index = stepIndex(value);
  return index === null ? "Step unknown" : `Step ${index + 1} · ${STEPS[index]}`;
}

export default async function ApplicationProgress() {
  await requireAdmin();
  // Select diagnostics only. Never fetch answers, images or work samples here.
  const drafts = await db.$queryRaw<Progress[]>`
    SELECT d.id, u.name, u.email, d."updatedAt", d.data->'step' AS step,
           d.data->'missing' AS missing, d.data->'incident' AS incident,
           d.data->'consents' = '[true,true,true,true,true,true]'::jsonb AS consented,
           lower(trim(d.data#>>'{values,email}')) = lower(u.email) AS matches
    FROM "EnrollmentDraft" d JOIN "User" u ON u.id = d."userId"
    WHERE NOT EXISTS (SELECT 1 FROM "Creative" c WHERE c."userId" = u.id)
    ORDER BY d."updatedAt" DESC`;
  return <section className="space-y-4">
    <h2 className="text-2xl font-semibold">Application progress</h2>
    <p className="text-sm text-stone-300">{drafts.length} unsubmitted drafts. Missing items can be work in progress.
      The last reported issue may already be resolved. Older drafts have no tracking until edited.</p>
    <ul className="divide-y divide-stone-800 rounded-xl bg-stone-900 px-4">
      {drafts.map(draft => {
        const event = draft.incident;
        const issue = event?.issue;
        const at = typeof event?.at === "string" ? Date.parse(event.at) : NaN;
        const missing = labels(draft.missing);
        return <li key={draft.id} className="space-y-1 py-4 break-words text-sm">
          <h3 className="font-semibold text-brand-mint">{draft.name} {draft.email}</h3>
          <p>{stepName(draft.step)}</p>
          <p className="text-stone-400">Saved {draft.updatedAt.toUTCString()}</p>
          {Array.isArray(draft.missing) && <p>{missing ? `Needs attention · ${missing}` : "Required checklist complete"}</p>}
          {typeof issue === "string" && Object.hasOwn(issues, issue) &&
            <p className="text-amber-300">Last issue · {issues[issue]} · {stepName(event?.step)}
              {labels(event?.fields) && ` · ${labels(event?.fields)}`}
              {Number.isFinite(at) && ` · ${new Date(at).toUTCString()}`}</p>}
          {!draft.consented ? <p className="text-stone-400">Waiting for the applicant’s six required consents.</p>
            : !draft.matches ? <p className="text-stone-400">Ask the applicant to check their account email.</p>
            : !missing && <SubmitDraft key={draft.updatedAt.toISOString()} id={draft.id}
                version={draft.updatedAt.toISOString()} email={draft.email} />}
        </li>;
      })}
    </ul>
  </section>;
}
