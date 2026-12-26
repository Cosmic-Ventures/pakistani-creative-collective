"use client";

import { useEffect, useRef } from "react";
import { recordView } from "@/lib/activity-actions";

// Count visible mounts only, excluding prefetches and repeated effect setup.
export function MemberView({ view }: { view: "directory" | "profiles" }) {
  const counted = useRef(false);
  useEffect(() => {
    function count() {
      if (document.visibilityState !== "visible" || counted.current) return;
      counted.current = true;
      void recordView(view).catch(() => {});
    }
    count();
    document.addEventListener("visibilitychange", count);
    return () => document.removeEventListener("visibilitychange", count);
  }, [view]);
  return null;
}
