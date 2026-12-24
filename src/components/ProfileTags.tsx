"use client";

import { useActionState, useState } from "react";
import { ALL_ROLES } from "@/lib/enroll-constants";
import { saveProfileTags } from "@/lib/profile-actions";

const control = "size-10 shrink-0 rounded-full hover:bg-brand-mint disabled:opacity-25 text-lg";
const button = "rounded-full bg-brand-green text-brand-cream px-5 py-3 font-semibold disabled:opacity-50";

export default function ProfileTags({ initial }: { initial: string[] }) {
  const [roles, setRoles] = useState(() => {
    const trimmed = initial.map(role => role.trim()).filter(Boolean);
    return trimmed.filter((role, i) => trimmed.findIndex(r => r.toLowerCase() === role.toLowerCase()) === i);
  });
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [result, action, pending] = useActionState(saveProfileTags, null);

  function add() {
    const value = draft.trim();
    if (!value || value.includes(",") || value.length > 100) {
      setNotice("Enter one role at a time, up to 100 characters, without commas.");
      return;
    }
    const matches = (role: string) => role.toLowerCase() === value.toLowerCase();
    if (roles.some(matches)) {
      setNotice("That tag is already on your list.");
      return;
    }
    setRoles([...roles, ALL_ROLES.find(matches) ?? value]);
    setDraft("");
    setNotice("Unsaved changes");
  }

  function move(index: number, target: number) {
    const next = [...roles];
    next.splice(target, 0, ...next.splice(index, 1));
    setRoles(next);
    setNotice(roles[index] + " moved to position " + (target + 1) + ". Save tags to apply.");
  }

  return (
    <form action={action} className="mb-6 rounded-2xl bg-white p-3 sm:p-6 text-sm text-brand-green">
      <fieldset disabled={pending} className="min-w-0 space-y-3">
        <legend className="font-heading uppercase text-xl mb-2">Role tags</legend>
        <p>Put your main role first. Directory cards show your first three tags. Your profile shows four before “more roles”.</p>
        <ol className="space-y-2">
          {roles.map((role, i) => (
            <li key={role} className="flex items-center rounded-xl bg-brand-mint/25 pl-3 py-1">
              <input type="hidden" name="roles" value={role} />
              <span className="flex-1 min-w-0 break-words font-semibold">{i + 1}. {role}</span>
              <button type="button" className={control} disabled={!i} aria-label={`Move ${role} up`} onClick={() => move(i, i - 1)}>↑</button>
              <button type="button" className={control} disabled={i === roles.length - 1} aria-label={`Move ${role} down`} onClick={() => move(i, i + 1)}>↓</button>
              <button type="button" className={control} aria-label={`Remove ${role}`} onClick={() => {
                setRoles(roles.filter(r => r !== role));
                setNotice("Unsaved changes");
              }}>×</button>
            </li>
          ))}
        </ol>
        <label htmlFor="new-role" className="block">Choose a role or type your own</label>
        <div className="flex gap-2">
          <input id="new-role" list="role-options" className="min-w-0 flex-1 rounded-lg border border-brand-green/40 px-3 text-base" placeholder="e.g. Director"
            value={draft} onChange={event => {
              setDraft(event.target.value);
              setNotice(event.target.value.trim() ? "Tap Add to include this role." : "");
            }}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                add();
              }
            }} />
          <datalist id="role-options">{ALL_ROLES.map(role => <option key={role} value={role} />)}</datalist>
          <button type="button" className={button} onClick={add}>Add</button>
        </div>
        <button className={button} disabled={!roles.length || !!draft.trim()} onClick={() => setNotice("")}>
          {pending ? "Saving…" : "Save tags"}
        </button>
        <p role="status">{notice || (!roles.length ? "Add at least one role." : result && ("error" in result ? result.error : "Tags saved."))}</p>
      </fieldset>
    </form>
  );
}
