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
  const q = new URL(request.url).searchParams.get("q")?.trim().toLocaleLowerCase() ?? "";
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
