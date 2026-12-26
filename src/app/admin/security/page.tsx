import { requireAdmin } from "@/lib/session";
import { db } from "@/lib/db";
import { isMissingSchemaError } from "@/lib/db-availability";

export default async function SecurityPage() {
  await requireAdmin();
  const events = await db.securityEvent.findMany({ orderBy: { createdAt: "desc" }, take: 100 })
    .catch(error => { if (isMissingSchemaError(error)) return null; throw error; });
  if (!events) return <p>Security log awaiting database update.</p>;
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(events.map(event => event.actor))] } },
    select: { id: true, name: true, email: true },
  });
  const names = new Map(users.map(user => [user.id, user.name || user.email]));
  return <section className="space-y-4">
    <h2 className="text-2xl font-semibold">Security log</h2>
    <p className="text-sm text-stone-300">Latest 100 sign-in events and admin requests. A request can be recorded even when the change fails.</p>
    <ol className="divide-y divide-stone-800 rounded-xl bg-stone-900 px-4">
      {events.map(event => <li key={event.id} className="py-4 break-words">
        <p className="text-xs text-stone-400">{event.createdAt.toUTCString()}</p>
        <p className="mt-1 text-brand-mint">{names.get(event.actor) ?? event.actor}</p>
        <p className="first-letter:uppercase">{event.operation.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}</p>
        {event.target && <p className="text-xs text-stone-400">Record {event.target}</p>}
      </li>)}
    </ol>
  </section>;
}
