import Link from "next/link";
import { notFound } from "next/navigation";
import { Compass, MessageCircle, ShieldCheck } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCategories, getRecentlyDiscovered } from "@/lib/data";
import { SearchForm } from "@/components/SearchForm";
import { CategoryIcon } from "@/components/CategoryIcon";
import { BusinessCard } from "@/components/BusinessCard";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, categories, recent] = await Promise.all([getDictionary(lang), getCategories(lang), getRecentlyDiscovered()]);
  const steps = [
    { icon: Compass, title: dict.home.how1Title, body: dict.home.how1Body },
    { icon: ShieldCheck, title: dict.home.how2Title, body: dict.home.how2Body },
    { icon: MessageCircle, title: dict.home.how3Title, body: dict.home.how3Body },
  ];

  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden="true" className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-sun/40 blur-3xl" />
        <div aria-hidden="true" className="absolute -left-32 top-40 h-72 w-72 rounded-full bg-terracotta/20 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-14 sm:pt-20">
          <p className="mb-4 inline-block rounded-full bg-forest px-3 py-1 text-xs font-semibold uppercase tracking-wider text-cream">
            {dict.hero.region}
          </p>
          <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl">{dict.hero.title}</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">{dict.hero.subtitle}</p>
          <div className="mt-8">
            <SearchForm lang={lang} dict={dict} categories={categories} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4" aria-labelledby="cat-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="cat-title" className="text-2xl font-bold">{dict.home.categoriesTitle}</h2>
          <Link href={`/${lang}/categorias`} className="text-sm font-semibold text-terracotta hover:underline">
            {dict.home.allCategories}
          </Link>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {categories.slice(0, 10).map((c) => (
            <li key={c.slug}>
              <Link
                href={`/${lang}/buscar?categoria=${c.slug}`}
                className="flex h-full items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm font-medium ring-1 ring-sand hover:ring-terracotta"
              >
                <span className="shrink-0 rounded-xl bg-cream p-2 text-terracotta"><CategoryIcon name={c.icon} /></span>
                <span className="min-w-0 hyphens-auto break-words">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {recent.length > 0 && (
        <section className="mx-auto mt-16 max-w-6xl px-4" aria-labelledby="recent-title">
          <h2 id="recent-title" className="text-2xl font-bold">{dict.home.recentTitle}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {recent.map((b) => <BusinessCard key={b.id} b={b} lang={lang} dict={dict} />)}
          </div>
        </section>
      )}

      <section className="mx-auto mt-16 max-w-6xl px-4" aria-labelledby="how-title">
        <h2 id="how-title" className="text-2xl font-bold">{dict.home.howTitle}</h2>
        <ol className="mt-5 grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="rounded-3xl bg-white p-6 ring-1 ring-sand">
              <span className="flex items-center gap-3">
                <span className="rounded-xl bg-forest p-2 text-cream"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                <span className="text-sm font-bold text-muted">{i + 1}</span>
              </span>
              <h3 className="mt-4 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="flex flex-col gap-6 rounded-3xl bg-forest p-8 text-cream sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold">{dict.home.ownerTitle}</h2>
            <p className="mt-2 text-cream/80">{dict.home.ownerBody}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={`/${lang}/anadir-negocio`} className="rounded-full bg-sun px-5 py-3 font-semibold text-ink hover:brightness-95">
              {dict.nav.addBusiness}
            </Link>
            <Link href={`/${lang}/reclamar-ficha`} className="rounded-full border border-cream/40 px-5 py-3 font-semibold hover:bg-cream/10">
              {dict.nav.claim}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
