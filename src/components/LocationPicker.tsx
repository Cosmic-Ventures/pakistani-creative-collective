"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CITY_NAME_MAX_LENGTH } from "@/lib/job-locations";

type Location = { value: string; label: string };
type LocationSearch = { query: string; results: Location[]; failed?: boolean };

export default function LocationPicker({
  initial = [],
  onChange,
  dark = false,
  countryCode,
  inputClassName,
  region,
}: {
  initial?: string[];
  onChange?: (cities: string[]) => void;
  dark?: boolean;
  countryCode?: string;
  inputClassName?: string;
  region?: { value: string; onChange: (value: string) => void };
}) {
  const singleCity = Boolean(countryCode);
  const limit = singleCity || region ? 1 : 3;
  const minQueryLength = singleCity ? 1 : 2;
  const inputId = useId();
  const resultsRef = useRef<HTMLDivElement>(null);
  const [selectedLocations, setSelectedLocations] = useState<string[]>(() => initial.slice(0, limit));
  const selected = region ? (region.value ? [region.value] : []) : selectedLocations;
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<LocationSearch | null>(null);
  const [open, setOpen] = useState(false);
  const term = query.trim();
  const hasRemoteOption = Boolean(region && "remote".startsWith(term.toLowerCase()));
  const canSearch = term.length >= minQueryLength && selected.length < limit;
  const activeSearch = search?.query === term ? search : null;
  const options = activeSearch?.results.filter(({ value }) => !selected.includes(value)) ?? [];
  const canAddCustom = singleCity && activeSearch && !options.some(({ value }) =>
    value.localeCompare(term, undefined, { sensitivity: "base" }) === 0
  );
  const input = inputClassName ?? (dark
    ? "w-full rounded-lg border border-stone-700 bg-stone-950 px-3 py-2 text-sm text-stone-100 placeholder:text-stone-600"
    : "w-full rounded-lg border border-brand-green/20 bg-white px-3 py-2 text-sm text-brand-brown placeholder:text-brand-brown/40");

  useEffect(() => {
    if (!canSearch) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: term });
    if (countryCode) params.set("country", countryCode);
    const timer = setTimeout(() => {
      fetch(`/api/locations?${params}`, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error("Location search failed");
          return response.json() as Promise<{ locations?: Location[] }>;
        })
        .then((data) => {
          if (!controller.signal.aborted) setSearch({ query: term, results: data.locations ?? [] });
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearch({ query: term, results: [], failed: true });
        });
    }, 220);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [canSearch, countryCode, term]);

  function changeCities(cities: string[]) {
    setSelectedLocations(cities);
    onChange?.(cities);
  }

  function add(value: string) {
    if (selected.length >= limit || selected.includes(value)) return;
    if (region) region.onChange(value);
    else changeCities([...selected, value]);
    setQuery("");
    setSearch(null);
    setOpen(false);
  }

  function remove(value: string) {
    if (region) region.onChange("");
    else changeCities(selected.filter((item) => item !== value));
  }

  const optionClass = "block w-full px-3 py-2 text-left text-sm hover:bg-brand-mint/30 focus-visible:bg-brand-mint/30";

  return (
    <div onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      {region ? <input type="hidden" name="region" value={region.value} />
        : singleCity ? <input type="hidden" name="city" value={selected[0] ?? ""} /> : (
        <>
          <input type="hidden" name="locations" value={JSON.stringify(selected)} />
          <input type="hidden" name="location" value={selected[0] ?? ""} />
        </>
      )}
      <label htmlFor={selected.length < limit ? inputId : undefined} className={singleCity
        ? "mb-1 block text-sm font-semibold"
        : dark ? "mb-1 block text-xs text-stone-400" : "mb-1 block text-sm text-brand-brown/70"}>
        {region ? "Region (optional)"
          : singleCity ? "City" : "Locations (up to 3)"}
      </label>
      {(selected.length > 0 || (!singleCity && !region)) && (
        <div className="mb-2 flex flex-wrap gap-2">
          {selected.map((place) => (
            <span key={place} className={dark
              ? "inline-flex min-w-0 items-center gap-1.5 rounded-full border border-emerald-800 bg-emerald-950/50 px-3 py-1 text-xs text-emerald-200"
              : "inline-flex min-w-0 items-center gap-1.5 rounded-full border border-brand-mint bg-brand-mint/30 px-3 py-1 text-xs text-brand-green"}>
              <span className="break-words [overflow-wrap:anywhere]">{place}</span>
              <button type="button" aria-label={`Remove ${place}`} onClick={() => remove(place)}
                className="shrink-0 font-bold opacity-70 hover:opacity-100">×</button>
            </span>
          ))}
          {selected.length === 0 && <span className="text-xs text-stone-500">No locations selected</span>}
        </div>
      )}
      {selected.length < limit && (
        <div className="relative">
          <input id={inputId} value={query} onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            if (region) {
              event.currentTarget.setCustomValidity(event.target.value.trim() ? "Choose a location from the list." : "");
            }
          }}
            onFocus={() => setOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setOpen(false);
              if ((canSearch || hasRemoteOption) && (event.key === "Enter" || event.key === "ArrowDown")) {
                event.preventDefault();
                if (open) resultsRef.current?.querySelector("button")?.focus();
                else setOpen(true);
              }
            }}
            placeholder={singleCity ? "Search for a city…" : "Search city or country…"} autoComplete="off" className={input}
            required={singleCity} maxLength={singleCity ? CITY_NAME_MAX_LENGTH : undefined} />
          {open && (canSearch || hasRemoteOption) && (
            <div ref={resultsRef} className={dark
              ? "absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-stone-700 bg-stone-900 shadow-xl"
              : "absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-brand-green/20 bg-white shadow-xl"}>
              {hasRemoteOption && (
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => add("Remote")}
                  className={optionClass}>Remote</button>
              )}
              {canSearch && !activeSearch && <p role="status" className="px-3 py-2 text-xs opacity-60">Searching locations…</p>}
              {options.map(({ value, label }) => (
                <button key={value} type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => add(value)} className={optionClass}>{label}</button>
              ))}
              {canAddCustom && (
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => add(term)}
                  className={`${optionClass} break-words [overflow-wrap:anywhere]`}>Use “{term}”</button>
              )}
              {activeSearch && !singleCity && !hasRemoteOption && options.length === 0 && (
                <p className="px-3 py-2 text-xs opacity-60">{activeSearch.failed ? "Location search is unavailable." : "No matching city found."}</p>
              )}
            </div>
          )}
        </div>
      )}
      {!singleCity && !region && <p className="mt-1 text-xs opacity-50">Choose up to three cities from the GeoNames worldwide catalog.</p>}
    </div>
  );
}
