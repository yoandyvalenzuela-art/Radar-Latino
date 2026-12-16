/**
 * Señales públicas y verificables de relación con la comunidad latina.
 * Solo se usa lo que el negocio dice de sí mismo (tipo de cocina, descripción, idioma de su web).
 * Nunca el nombre o apellido de una persona.
 */

export type Signal = { kind: "cuisine" | "self_description" | "business_name" | "website_language" | "website_text"; value: string; source: string };

export const LATIN_CUISINES = [
  "mexican", "peruvian", "colombian", "venezuelan", "argentinian", "argentine", "brazilian", "cuban", "chilean",
  "bolivian", "ecuadorian", "dominican", "puerto_rican", "salvadoran", "guatemalan", "honduran", "nicaraguan",
  "costa_rican", "panamanian", "paraguayan", "uruguayan", "latin_american", "caribbean", "tex-mex", "arepa", "empanada", "tacos", "churros",
];

/** Palabras con las que un negocio se describe a sí mismo (no nombres de personas). */
export const SELF_DESCRIPTION_WORDS = [
  "latino", "latina", "latinoamerican", "lateinamerikan", "latin food", "latin shop", "comida latina", "productos latinos",
  "mexican", "mexikan", "mexicano", "mexicana", "peruan", "peruano", "peruana", "kolumbian", "colombian", "colombiano", "colombiana",
  "venezolan", "venezuel", "argentin", "brasilian", "brasileñ", "brazilian", "kubanisch", "cubano", "cubana", "chilen", "bolivian",
  "ecuadorian", "dominican", "dominikan", "salvadoreñ", "guatemaltec", "hondureñ", "paraguay", "uruguay", "karibisch", "caribeñ",
  "arepa", "empanada", "taquería", "taqueria", "tacos", "ceviche", "pupusa", "tequila", "mezcal", "churro", "salsa-kurs", "bachata",
  "hablamos español", "se habla español", "atendemos en español", "wir sprechen spanisch",
];

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function signalsFromOsmTags(tags: Record<string, string>): Signal[] {
  const out: Signal[] = [];
  const cuisines = (tags.cuisine ?? "").split(/[;,]/).map((c) => c.trim().toLowerCase()).filter(Boolean);
  for (const c of cuisines) if (LATIN_CUISINES.includes(c)) out.push({ kind: "cuisine", value: c, source: "osm:cuisine" });
  for (const key of ["description", "description:es", "description:de"]) {
    const v = tags[key];
    if (!v) continue;
    const words = matchWords(v);
    if (words.length) out.push({ kind: "self_description", value: words.join(", "), source: `osm:${key}` });
  }
  const nameWords = matchWords(tags.name ?? "");
  if (nameWords.length) out.push({ kind: "business_name", value: nameWords.join(", "), source: "osm:name" });
  return out;
}

export function matchWords(text: string): string[] {
  const t = norm(text);
  return [...new Set(SELF_DESCRIPTION_WORDS.filter((w) => t.includes(norm(w))))];
}

/** Señal fuerte = tipo de cocina o autodescripción. El nombre comercial solo es una pista débil. */
export function hasStrongSignal(signals: Signal[]): boolean {
  return signals.some((s) => s.kind !== "business_name");
}
