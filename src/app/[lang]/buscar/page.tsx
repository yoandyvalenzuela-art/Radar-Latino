import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { getActiveCities, getCategories, getSubcategories, searchBusinesses } from "@/lib/data";
import { parseLocationInput } from "@/lib/validation";
import { SearchForm } from "@/components/SearchForm";
import { BusinessCard } from "@/components/BusinessCard";

export async function generateMetadata({ params }: PageProps<"/[lang]/buscar">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).search.title, robots: { index: false } };
}

const str = (v: string | string[] | undefined) => (typeof v === "string" ? v.slice(0, 100) : "");

export default async function SearchPage({ params, searchParams }: PageProps<"/[lang]/buscar">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const sp = await searchParams;
  const donde = str(sp.donde);
  const categoria = str(sp.categoria);
  const q = str(sp.q);

  const [dict, categories, cities] = await Promise.all([getDictionary(lang), getCategories(lang), getActiveCities()]);
  const location = parseLocationInput(donde, cities);
  const validCategory = /^[a-z0-9-]{1,60}$/.test(categoria) ? categoria : undefined;
  const parentSlug = categories.some((c) => c.slug === validCategory) ? validCategory : undefined;
  const subcategories = parentSlug ? await getSubcategories(parentSlug, lang) : [];
  const results = location.unknown
    ? []
    : await searchBusinesses({ q, category: validCategory, city: location.citySlug, postalPrefix: location.postalPrefix });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.search.title}</h1>
      <div className="mt-6">
        <SearchForm lang={lang} dict={dict} categories={categories} defaults={{ donde, categoria: validCategory, q }} />
      </div>

      {subcategories.length > 0 && (
        <nav aria-label={dict.search.subcategories} className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-muted">{dict.search.subcategories}:</span>
          {subcategories.map((s) => {
            const qs = new URLSearchParams({ ...(donde && { donde }), ...(q && { q }), categoria: s.slug });
            return <Link key={s.slug} href={`/${lang}/buscar?${qs}`} className="rounded-full bg-white px-3 py-1.5 text-sm ring-1 ring-sand hover:ring-terracotta">{s.name}</Link>;
          })}
        </nav>
      )}

      {location.unknown && (
        <p role="status" className="mt-6 rounded-2xl bg-sun/20 p-4 text-sm">
          {fill(dict.search.unknownCity, { city: location.unknown, cities: cities.map((c) => c.name).join(", ") })}
        </p>
      )}

      <section className="mt-8" aria-live="polite">
        <h2 className="sr-only">{dict.search.resultsFor}</h2>
        {results.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.map((b) => <BusinessCard key={b.id} b={b} lang={lang} dict={dict} />)}
          </div>
        ) : (
          <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-sand">
            <p className="text-lg font-bold">{dict.search.noResultsTitle}</p>
            <p className="mx-auto mt-2 max-w-xl text-muted">{dict.search.noResultsBody}</p>
            <Link
              href={`/${lang}/anadir-negocio`}
              className="mt-5 inline-block rounded-full bg-terracotta px-5 py-3 font-semibold text-white hover:bg-terracotta-dark"
            >
              {dict.nav.addBusiness}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
