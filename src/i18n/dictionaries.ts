import "server-only";
import type { Locale } from "./config";
import es from "./dictionaries/es.json";

export type Dictionary = typeof es;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  es: () => import("./dictionaries/es.json").then((m) => m.default),
  de: () => import("./dictionaries/de.json").then((m) => m.default),
};

export const getDictionary = (locale: Locale) => dictionaries[locale]();

export { fill } from "./fill";
