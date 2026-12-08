"use client";

import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";
import type { JobActionState } from "@/lib/job-actions";

export default function JobForm({
  action,
  submit,
  children,
  buttonClass,
  className,
  disabled = false,
  dark = false,
}: {
  action: (state: JobActionState, data: FormData) => Promise<JobActionState>;
  submit: string;
  children?: ReactNode;
  buttonClass: string;
  className?: string;
  disabled?: boolean;
  dark?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    // Keep the draft and selected file in place when the server rejects a field.
    startTransition(() => dispatch(formData));
  }

  return (
    <form action={dispatch} onSubmit={handleSubmit} className={className}>
      {children}
      <button type="submit" disabled={disabled || pending} className={`${buttonClass} disabled:opacity-55`}>
        {pending ? "Saving…" : submit}
      </button>
      {state && "error" in state && <p role="alert" className={`mt-2 text-sm ${dark ? "text-red-300" : "text-red-800"}`}>{state.error}</p>}
      {state && "success" in state && <p role="status" className={`mt-2 text-sm ${dark ? "text-brand-mint" : "text-brand-green"}`}>{state.success}</p>}
    </form>
  );
}
