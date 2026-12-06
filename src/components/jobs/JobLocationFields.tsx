"use client";

import { useState } from "react";
import LocationPicker from "@/components/LocationPicker";
import { JOB_WORK_ARRANGEMENTS } from "@/lib/job-locations";
import { jobField } from "./job-styles";

export default function JobLocationFields({ countries }: { countries: { code: string; name: string }[] }) {
  const [country, setCountry] = useState("");
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="mb-1 text-sm font-semibold text-brand-brown">Location</legend>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block min-w-0 text-sm font-semibold">
          <span className="mb-1 block">Country or territory</span>
          <select name="countryCode" className={`${jobField} truncate text-sm font-normal`} value={country}
            onChange={(event) => setCountry(event.target.value)} required>
            <option value="" disabled>Choose a country or territory</option>
            {countries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        {country && <LocationPicker key={country} countryCode={country} inputClassName={`${jobField} text-sm`} />}
      </div>
      <label className="block text-sm font-semibold sm:max-w-64">
        <span className="mb-1 block">Work arrangement</span>
        <select name="workArrangement" className={`${jobField} text-sm font-normal`}>
          {JOB_WORK_ARRANGEMENTS.map((arrangement) => <option key={arrangement}>{arrangement}</option>)}
        </select>
      </label>
    </fieldset>
  );
}
