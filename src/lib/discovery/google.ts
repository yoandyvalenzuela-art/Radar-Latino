/**
 * Google Places (New) en modo "solo identificadores": la máscara de campos pide únicamente places.id,
 * que Google factura como "Text Search Essentials (IDs Only)" sin coste.
 * Las condiciones de Google solo permiten guardar el place_id; los datos de la ficha nunca salen de Google.
 */
export async function textSearchPlaceIds(
  query: string,
  opts: { apiKey: string; fetchImpl?: typeof fetch; lat: number; lng: number; radiusMeters?: number },
): Promise<string[]> {
  const res = await (opts.fetchImpl ?? fetch)("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": opts.apiKey, "X-Goog-FieldMask": "places.id" },
    body: JSON.stringify({
      textQuery: query,
      languageCode: "de",
      regionCode: "DE",
      locationBias: { circle: { center: { latitude: opts.lat, longitude: opts.lng }, radius: opts.radiusMeters ?? 15000 } },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Google Places respondió ${res.status}`);
  const json = (await res.json()) as { places?: { id: string }[] };
  return (json.places ?? []).map((p) => p.id);
}

export function googleMapsLink(placeId: string): string {
  return `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`;
}

/** Consultas de texto por categoría (en alemán y español). */
export const GOOGLE_QUERIES = [
  "lateinamerikanisches Restaurant", "mexikanisches Restaurant", "peruanisches Restaurant", "kolumbianisches Restaurant",
  "venezolanisches Restaurant", "brasilianisches Restaurant", "argentinisches Restaurant", "lateinamerikanischer Supermarkt",
  "tienda latina", "peluquería latina", "Salsa Tanzschule", "spanischsprachiger Anwalt", "Übersetzer Spanisch beeidigt",
];
