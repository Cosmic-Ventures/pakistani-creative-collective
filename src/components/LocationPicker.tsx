"use client";

import { useEffect, useState } from "react";

export default function LocationPicker({
  initial = [],
  dark = false,
}: {
  initial?: string[];
  dark?: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(() => initial.slice(0, 3));
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ value: string; label: string }[]>([]);
  const [resultsFor, setResultsFor] = useState("");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const input = dark
    ? "w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder:text-stone-600"
    : "w-full rounded-lg border border-brand-green/20 bg-white px-3 py-2 text-sm text-brand-brown placeholder:text-brand-brown/40";

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || selected.length >= 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/locations?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((r) => r.json())
        .then((data: { locations?: { value: string; label: string }[] }) => { setResults(data.locations ?? []); setResultsFor(q); })
        .catch((e: unknown) => { if (!(e instanceof DOMException && e.name === "AbortError")) { setResults([]); setResultsFor(q); } })
        .finally(() => setLoading(false));
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, selected.length]);

  function add(value: string) {
    if (selected.length >= 3 || selected.includes(value)) return;
    setSelected((current) => [...current, value]);
    setQuery("");
    setResults([]);
    setOpen(false);
  }

  return <div>
    <input type="hidden" name="locations" value={JSON.stringify(selected)} />
    <input type="hidden" name="location" value={selected[0] ?? ""} />
    <label className={dark ? "block text-xs text-stone-400 mb-1" : "block text-sm text-brand-brown/70 mb-1"}>Locations (up to 3)</label>
    <div className="flex flex-wrap gap-2 mb-2">
      {selected.map((place) => <span key={place} className={dark
        ? "inline-flex items-center gap-1.5 rounded-full border border-emerald-800 bg-emerald-950/50 px-3 py-1 text-xs text-emerald-200"
        : "inline-flex items-center gap-1.5 rounded-full border border-brand-mint bg-brand-mint/30 px-3 py-1 text-xs text-brand-green"}>
        {place}<button type="button" aria-label={`Remove ${place}`} onClick={() => setSelected((xs) => xs.filter((x) => x !== place))} className="font-bold opacity-70 hover:opacity-100">×</button>
      </span>)}
      {selected.length === 0 && <span className="text-xs text-stone-500">No locations selected</span>}
    </div>
    {selected.length < 3 && <div className="relative">
      <input value={query} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)} placeholder="Search city or country…" autoComplete="off" className={input} aria-label="Search city and country" />
      {open && query.trim().length >= 2 && <div className={dark
        ? "absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-stone-700 bg-stone-900 shadow-xl"
        : "absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-brand-green/20 bg-white shadow-xl"}>
        {loading && <p className="px-3 py-2 text-xs opacity-60">Searching locations…</p>}
        {!loading && resultsFor === query && results.filter((r) => !selected.includes(r.value)).map((r) => <button key={r.value} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => add(r.value)} className="block w-full px-3 py-2 text-left text-sm hover:bg-brand-mint/30">{r.label}</button>)}
        {!loading && resultsFor === query && results.length === 0 && <p className="px-3 py-2 text-xs opacity-60">No matching city found.</p>}
      </div>}
    </div>}
    <p className="text-xs opacity-50 mt-1">Choose up to three cities from the GeoNames worldwide catalog.</p>
  </div>;
}
