import cityRows from "@/data/geonames-cities.json";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const locations = (cityRows as [string, string][]).map(([city, countryCode]) => ({
  city,
  country: countryNames.of(countryCode) ?? countryCode,
  countryCode,
}));

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.trim().toLocaleLowerCase() ?? "";
  const countryCode = params.get("country");

  if (countryCode) {
    if (!/^[A-Z]{2}$/.test(countryCode) || !q || q.length > 100) {
      return Response.json({ locations: [] });
    }
    const term = normalizeCity(q);
    if (!term) return Response.json({ locations: [] });
    const exact = new Set<string>();
    const starts = new Set<string>();
    const contains = new Set<string>();
    for (const place of locations) {
      if (place.countryCode !== countryCode) continue;
      const city = normalizeCity(place.city);
      if (city === term) exact.add(place.city);
      else if (city.startsWith(term) && starts.size < 50) starts.add(place.city);
      else if (city.includes(term) && contains.size < 50) contains.add(place.city);
    }
    const matches = [...exact, ...starts, ...contains].slice(0, 50);
    return Response.json({
      locations: matches.map((city) => ({ value: city, label: city })),
    }, { headers: { "Cache-Control": "no-store" } });
  }

  if (q.length < 2 || q.length > 80) return Response.json({ locations: [] });
  const starts: typeof locations = [];
  const contains: typeof locations = [];
  for (const place of locations) {
    const city = place.city.toLocaleLowerCase();
    const country = place.country.toLocaleLowerCase();
    if (city.startsWith(q)) starts.push(place);
    else if (city.includes(q) || country.includes(q)) contains.push(place);
    if (starts.length >= 50) break;
  }
  const result = [...starts, ...contains].slice(0, 50).map((p) => ({
    value: `${p.city}, ${p.country}`,
    label: `${p.city}, ${p.country}`,
  }));
  return Response.json({ locations: result }, { headers: { "Cache-Control": "no-store" } });
}

function normalizeCity(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
