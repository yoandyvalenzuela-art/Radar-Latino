import { MapPin, Search } from "lucide-react";
import type { Category } from "@/lib/data";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

type Props = {
  lang: Locale;
  dict: Dictionary;
  categories: Category[];
  defaults?: { donde?: string; categoria?: string; q?: string };
};

/** Formulario GET: funciona sin JavaScript y deja la búsqueda en la URL (se puede compartir). */
export function SearchForm({ lang, dict, categories, defaults = {} }: Props) {
  return (
    <form
      action={`/${lang}/buscar`}
      method="get"
      role="search"
      className="grid gap-2 rounded-3xl bg-white p-2 shadow-lg shadow-terracotta/10 ring-1 ring-sand sm:grid-cols-[1.2fr_1fr_1fr_auto]"
    >
      <label className="flex items-center gap-2 rounded-2xl px-3 py-2 focus-within:bg-cream">
        <MapPin className="h-5 w-5 shrink-0 text-terracotta" aria-hidden="true" />
        <span className="sr-only">{dict.search.location}</span>
        <input
          name="donde"
          defaultValue={defaults.donde}
          placeholder={dict.search.location}
          autoComplete="address-level2"
          className="w-full bg-transparent py-1 outline-none placeholder:text-muted"
        />
      </label>
      <label className="flex items-center rounded-2xl px-3 py-2 focus-within:bg-cream">
        <span className="sr-only">{dict.search.category}</span>
        <select name="categoria" defaultValue={defaults.categoria ?? ""} className="w-full bg-transparent py-1 outline-none">
          <option value="">{dict.search.allCategories}</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center rounded-2xl px-3 py-2 focus-within:bg-cream">
        <span className="sr-only">{dict.search.what}</span>
        <input
          name="q"
          defaultValue={defaults.q}
          placeholder={dict.search.whatPlaceholder}
          className="w-full bg-transparent py-1 outline-none placeholder:text-muted"
        />
      </label>
      <button
        type="submit"
        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-terracotta px-6 py-3 font-semibold text-white hover:bg-terracotta-dark"
      >
        <Search className="h-5 w-5" aria-hidden="true" />
        {dict.search.submit}
      </button>
    </form>
  );
}
