/** Descubrimiento en OpenStreetMap mediante Overpass API (datos abiertos, licencia ODbL). */
import { LATIN_CUISINES, signalsFromOsmTags, type Signal } from "./signals";

export const OSM_LICENSE = "ODbL 1.0, © OpenStreetMap contributors";

export type OsmElement = {
  type: "node" | "way" | "relation";
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export type Candidate = {
  source_kind: "osm";
  external_id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  website: string | null;
  address: string | null;
  category_hint: string | null;
  latino_signals: Signal[];
  raw: Record<string, string>;
  osm_profile_complete: boolean;
};

const NAME_REGEX =
  "latin|latino|latina|mexic|mexik|peru|colomb|kolumb|venezuel|argentin|brasil|brazil|cuba|kuba|chile|bolivi|ecuador|dominic|caribe|karib|arepa|empanada|taco|taquer|ceviche|pupusa|churro";

/** Consulta Overpass: lugares con cocina latinoamericana o que se describen como latinos, en un radio alrededor de la ciudad. */
export function buildOverpassQuery(lat: number, lng: number, radiusMeters = 12000): string {
  const cuisine = LATIN_CUISINES.join("|");
  const around = `(around:${radiusMeters},${lat},${lng})`;
  return `[out:json][timeout:60];
(
  nwr["cuisine"~"(^|;)(${cuisine})(;|$)",i]${around};
  nwr["name"~"${NAME_REGEX}",i]["shop"]${around};
  nwr["name"~"${NAME_REGEX}",i]["amenity"~"restaurant|cafe|fast_food|bar|pub|ice_cream"]${around};
  nwr["name"~"${NAME_REGEX}",i]["craft"]${around};
  nwr["name"~"${NAME_REGEX}",i]["office"]${around};
  nwr["description"~"${NAME_REGEX}",i]${around};
);
out center tags;`;
}

const CATEGORY_HINTS: [RegExp, string][] = [
  [/^(restaurant|fast_food|cafe|bar|pub|ice_cream|food_court)$/, "restaurantes"],
  [/^(supermarket|convenience|greengrocer|butcher|deli|bakery|beverages|alcohol)$/, "alimentacion"],
  [/^(hairdresser)$/, "peluquerias"],
  [/^(beauty|cosmetics|massage)$/, "belleza"],
  [/^(car_repair|car)$/, "talleres"],
  [/^(mobile_phone|computer|electronics|tailor)$/, "reparaciones"],
  [/^(travel_agency)$/, "viajes"],
  [/^(lawyer|tax_advisor|accountant|insurance)$/, "abogados"],
  [/^(translator)$/, "traduccion"],
  [/^(caterer)$/, "catering"],
];

export function categoryHint(tags: Record<string, string>): string | null {
  for (const key of ["amenity", "shop", "craft", "office"]) {
    const v = tags[key];
    if (!v) continue;
    for (const [re, cat] of CATEGORY_HINTS) if (re.test(v)) return cat;
  }
  return tags.shop || tags.craft || tags.office ? "otros" : null;
}

export function parseOverpass(json: { elements?: OsmElement[] }): Candidate[] {
  const out: Candidate[] = [];
  for (const el of json.elements ?? []) {
    const tags = el.tags ?? {};
    if (!tags.name) continue; // sin nombre comercial no hay negocio identificable
    if (tags.disused || tags["disused:shop"] || tags["disused:amenity"] || tags.abandoned) continue;
    const latino_signals = signalsFromOsmTags(tags);
    if (!latino_signals.length) continue;
    const lat = el.lat ?? el.center?.lat ?? null;
    const lng = el.lon ?? el.center?.lon ?? null;
    const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
    const address = [street, [tags["addr:postcode"], tags["addr:city"]].filter(Boolean).join(" ")].filter(Boolean).join(", ") || null;
    const phone = tags.phone ?? tags["contact:phone"] ?? null;
    const website = tags.website ?? tags["contact:website"] ?? null;
    out.push({
      source_kind: "osm",
      external_id: `${el.type}/${el.id}`,
      name: tags.name,
      lat,
      lng,
      phone,
      website,
      address,
      category_hint: categoryHint(tags),
      latino_signals,
      raw: tags,
      osm_profile_complete: Boolean(tags.opening_hours && (phone || website) && address),
    });
  }
  return out;
}

export async function fetchOverpass(
  query: string,
  opts: { endpoint: string; userAgent: string; fetchImpl?: typeof fetch },
): Promise<{ elements?: OsmElement[] }> {
  const res = await (opts.fetchImpl ?? fetch)(opts.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": opts.userAgent },
    body: new URLSearchParams({ data: query }).toString(),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`Overpass respondió ${res.status}`);
  return res.json();
}
