"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { discardEnrollmentDraft, saveEnrollmentDraft } from "@/lib/enroll-draft-actions";
import type { Issue } from "@/lib/enrollment-progress";

function cacheKey(owner: string) {
  return "pcc:enroll:" + owner;
}

// Keep only unsynced edits in this tab. Never apply them over a newer server draft.
export function readPending(owner: string, version: string | null, revision: unknown) {
  try {
    const cached = JSON.parse(sessionStorage.getItem(cacheKey(owner)) ?? "null");
    if (cached && (cached.version === version || (revision && revision === cached.inFlight))) {
      return JSON.parse(cached.data) as Record<string, unknown>;
    }
    sessionStorage.removeItem(cacheKey(owner));
  } catch { /* Storage can be disabled. */ }
  return null;
}

export function useEnrollmentDraft(owner: string, initial: string | null, recovered: boolean,
  snapshot: string, report: (issue: Issue) => void, submitting = false) {
  const version = useRef(initial);
  const latest = useRef(snapshot);
  const [persisted, setPersisted] = useState(recovered ? "" : snapshot);
  const inFlight = useRef("");
  const uncertain = useRef("");
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [savedAt, setSavedAt] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [warning, setWarning] = useState("");
  const dirty = useRef(recovered);
  const key = cacheKey(owner);

  const cache = useCallback(() => {
    try {
      if (!dirty.current) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({
        version: version.current, inFlight: inFlight.current || uncertain.current, data: latest.current,
      }));
    } catch { /* The server save and close warning still work without storage. */ }
  }, [key]);

  const save = useCallback(async function flush() {
    if (submitting || !mounted.current || inFlight.current || !dirty.current) return;
    const sent = latest.current;
    inFlight.current = crypto.randomUUID();
    cache();
    setSaving(true);
    const revision = inFlight.current;
    const result = await saveEnrollmentDraft(
      { ...JSON.parse(sent), revision }, owner, version.current, uncertain.current
    ).catch(() => {
      // A lost response may have committed. Retry only over our own write.
      uncertain.current = revision;
      return { ok: false, reason: "save" } as const;
    });
    setSaving(false);
    inFlight.current = "";
    if (!result.ok) {
      if (!mounted.current) return;
      setWarning(result.reason === "session" ? "Sign in again in a new tab with the same account, then try saving here."
        : result.reason === "conflict" ? "This application changed elsewhere. Keep this tab open and compare your answers in a new tab."
        : "Unable to save. Keep this tab open. We’ll retry automatically.");
      if (result.reason !== "conflict") report(result.reason);
      clearTimeout(timer.current);
      if (result.reason === "save") timer.current = setTimeout(flush, 15000);
      return;
    }
    uncertain.current = "";
    version.current = result.savedAt;
    setPersisted(sent);
    dirty.current = latest.current !== sent;
    setSavedAt(result.savedAt);
    setWarning("");
    cache();
    if (dirty.current) void flush();
  }, [cache, owner, report, submitting]);

  useEffect(() => {
    latest.current = snapshot;
    dirty.current = !!inFlight.current || snapshot !== persisted;
    cache();
    if (dirty.current) timer.current = setTimeout(save, 900);
    return () => clearTimeout(timer.current);
  }, [snapshot, save, cache, persisted]);

  useEffect(() => {
    mounted.current = true;
    function leaving(e: BeforeUnloadEvent) {
      if (dirty.current) { e.preventDefault(); e.returnValue = true; }
    }
    function hidden() { if (document.hidden) void save(); }
    window.addEventListener("beforeunload", leaving);
    window.addEventListener("online", save);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      clearTimeout(timer.current);
      mounted.current = false;
      window.removeEventListener("beforeunload", leaving);
      window.removeEventListener("online", save);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [save]);

  async function discard() {
    if (!version.current || inFlight.current || !confirm("Delete this draft and clear all your answers?")) return;
    clearTimeout(timer.current);
    inFlight.current = "discard";
    setSaving(true);
    if (await discardEnrollmentDraft(owner, version.current).catch(() => false)) {
      dirty.current = false;
      cache();
      window.location.reload();
      return;
    }
    inFlight.current = "";
    setSaving(false);
    setWarning("Could not discard this draft. Your answers are still here.");
  }

  const changed = snapshot !== persisted;
  return { savedAt, save, saving, discard, warning,
    message: warning ? "Changes not confirmed" : saving || changed ? "Saving changes…" : savedAt ? "All changes saved" : "Changes save automatically" };
}
