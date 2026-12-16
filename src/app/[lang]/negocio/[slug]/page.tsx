import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Clock, Globe, Languages, MapPin, MessageCircle, Navigation, Phone, ShoppingBag, CalendarCheck, Tag } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { getBusiness, trackView } from "@/lib/data";
import { clickHref } from "@/lib/links";
import { photoUrl } from "@/lib/photos";
import { MapView } from "@/components/MapView";
import { ContactForm } from "@/components/ContactForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/negocio/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const b = await getBusiness(slug, lang);
  if (!b) return {};
  const desc = b.text.description ?? [b.categories[0]?.name, b.city].filter(Boolean).join(" · ");
  return {
    title: `${b.name}${b.city ? ` · ${b.city}` : ""}`,
    description: desc.slice(0, 160),
    alternates: { languages: { es: `/es/negocio/${b.slug}`, de: `/de/negocio/${b.slug}` } },
    openGraph: b.photos[0] ? { images: [photoUrl(b.photos[0].path)] } : undefined,
  };
}

const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless/i;

export default async function BusinessPage({ params }: PageProps<"/[lang]/negocio/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang) || !/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  const [dict, b] = await Promise.all([getDictionary(lang), getBusiness(slug, lang)]);
  if (!b) notFound();
  const t = dict.business;

  const h = await headers();
  if (!BOT_RE.test(h.get("user-agent") ?? "") && !h.get("next-router-prefetch") && h.get("purpose") !== "prefetch") {
    await trackView(b.id, `/negocio/${b.slug}`);
  }

  const address = [b.street_address, [b.postal_code, b.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const actions = [
    b.whatsapp && { href: clickHref(b.slug, "whatsapp", lang), label: t.whatsapp, icon: MessageCircle, primary: true },
    b.phone && { href: clickHref(b.slug, "phone", lang), label: t.call, icon: Phone, primary: !b.whatsapp },
    b.website && { href: clickHref(b.slug, "website", lang), label: t.website, icon: Globe },
    b.online_shop_url && { href: clickHref(b.slug, "online_shop", lang), label: t.onlineShop, icon: ShoppingBag },
    b.booking_url && { href: clickHref(b.slug, "booking", lang), label: t.booking, icon: CalendarCheck },
    (b.coords || (b.show_address && b.street_address)) && { href: clickHref(b.slug, "directions", lang), label: t.directions, icon: Navigation },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Phone; primary?: boolean }[];
  const socials = Object.entries(b.social_links);
  const hoursByDay = new Map<number, { opens: string; closes: string }[]>();
  for (const x of b.hours) hoursByDay.set(x.weekday, [...(hoursByDay.get(x.weekday) ?? []), x]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: b.name,
    description: b.text.description ?? undefined,
    telephone: b.phone ?? undefined,
    url: b.website ?? undefined,
    address: b.city ? { "@type": "PostalAddress", streetAddress: b.street_address ?? undefined, postalCode: b.postal_code ?? undefined, addressLocality: b.city, addressCountry: "DE" } : undefined,
    geo: b.coords ? { "@type": "GeoCoordinates", latitude: b.coords.lat, longitude: b.coords.lng } : undefined,
  };

  return (
    <article className="mx-auto max-w-6xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {b.photos[0] && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl(b.photos[0].path)} alt={b.photos[0].alt} className="mb-6 aspect-[21/9] w-full rounded-3xl object-cover" />
      )}

      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap gap-2">
            {b.categories.map((c) => (
              <Link key={c.slug} href={`/${lang}/buscar?categoria=${c.slug}`} className="rounded-full bg-sand px-3 py-1 text-xs font-semibold hover:bg-sun/40">{c.name}</Link>
            ))}
          </div>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-5xl">{b.name}</h1>
          {(address || b.service_area) && (
            <p className="mt-2 flex items-center gap-1 text-muted"><MapPin className="h-4 w-4" aria-hidden="true" />{b.show_address && address ? address : b.service_area ?? b.city}</p>
          )}
        </div>
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map(({ href, label, icon: Icon, primary }) => (
              <a key={label} href={href} rel="nofollow noopener" className={`inline-flex items-center gap-2 rounded-full px-5 py-3 font-semibold ${primary ? "bg-terracotta text-white hover:bg-terracotta-dark" : "bg-white ring-1 ring-sand hover:ring-terracotta"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />{label}
              </a>
            ))}
          </div>
        )}
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-10">
          {b.otherLocaleHasText && <p className="rounded-2xl bg-sun/20 p-4 text-sm">{t.otherLanguage}</p>}
          {b.text.description && (
            <section><h2 className="text-2xl font-bold">{t.about}</h2><p className="mt-3 whitespace-pre-line leading-relaxed">{b.text.description}</p></section>
          )}
          {b.text.story && (
            <section className="rounded-3xl bg-forest p-6 text-cream sm:p-8">
              <h2 className="text-2xl font-bold">{t.story}</h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-cream/90">{b.text.story}</p>
            </section>
          )}
          {b.text.products.length > 0 && (
            <section>
              <h2 className="text-2xl font-bold">{t.products}</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {b.text.products.map((p) => <li key={p} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-sand">{p}</li>)}
              </ul>
            </section>
          )}
          {b.offers.length > 0 && (
            <section>
              <h2 className="text-2xl font-bold">{t.offers}</h2>
              <ul className="mt-3 space-y-2">
                {b.offers.map((o) => (
                  <li key={o.title} className="flex gap-3 rounded-2xl bg-sun/20 p-4">
                    <Tag className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">{o.title}</p>
                      {o.description && <p className="text-sm">{o.description}</p>}
                      {o.until && <p className="text-xs text-muted">{fill(t.until, { date: new Date(o.until).toLocaleDateString(lang === "de" ? "de-DE" : "es-ES") })}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {b.photos.length > 1 && (
            <section>
              <h2 className="text-2xl font-bold">{t.photos}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {b.photos.slice(1).map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={p.path} src={photoUrl(p.path)} alt={p.alt} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
                ))}
              </div>
            </section>
          )}
          {b.coords && (
            <section><h2 className="mb-3 text-2xl font-bold">{t.map}</h2><MapView lat={b.coords.lat} lng={b.coords.lng} label={b.name} /></section>
          )}
          {b.email && (
            <section id="contacto">
              <h2 className="text-2xl font-bold">{t.contactTitle}</h2>
              <p className="mb-4 mt-1 text-muted">{t.contactIntro}</p>
              <ContactForm lang={lang} slug={b.slug} t={t} forms={dict.forms} />
            </section>
          )}
        </div>

        <aside className="space-y-4">
          {b.hours.length > 0 && (
            <section className="rounded-3xl bg-white p-5 ring-1 ring-sand">
              <h2 className="flex items-center gap-2 font-bold"><Clock className="h-5 w-5 text-terracotta" aria-hidden="true" />{t.hours}</h2>
              <dl className="mt-3 space-y-1 text-sm">
                {t.weekdays.map((d, i) => (
                  <div key={d} className="flex justify-between gap-4">
                    <dt>{d}</dt>
                    <dd className="text-right">{hoursByDay.get(i + 1)?.map((x) => `${x.opens.slice(0, 5)}–${x.closes.slice(0, 5)}`).join(", ") ?? <span className="text-muted">{t.closed}</span>}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <section className="rounded-3xl bg-white p-5 text-sm ring-1 ring-sand">
            <h2 className="font-bold">{t.contact}</h2>
            <ul className="mt-3 space-y-2">
              {b.phone && <li className="flex items-center gap-2"><Phone className="h-4 w-4 text-terracotta" aria-hidden="true" /><a href={clickHref(b.slug, "phone", lang)} rel="nofollow">{b.phone}</a></li>}
              {b.website && <li className="flex items-center gap-2"><Globe className="h-4 w-4 text-terracotta" aria-hidden="true" /><a href={clickHref(b.slug, "website", lang)} rel="nofollow noopener" className="truncate hover:underline">{b.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></li>}
              {socials.map(([net]) => (
                <li key={net}><a href={clickHref(b.slug, "social", lang, net)} rel="nofollow noopener" className="capitalize hover:underline">{net}</a></li>
              ))}
              {b.languages.length > 0 && (
                <li className="flex items-center gap-2"><Languages className="h-4 w-4 text-terracotta" aria-hidden="true" />{b.languages.map((l) => t.langNames[l as keyof typeof t.langNames] ?? l).join(", ")}</li>
              )}
            </ul>
          </section>
          <section className="rounded-3xl bg-sand/60 p-5 text-sm">
            <p className="font-semibold">{t.isYours}</p>
            <Link href={`/${lang}/reclamar-ficha?negocio=${b.slug}`} className="mt-1 block text-terracotta hover:underline">{t.claim}</Link>
            <Link href={`/${lang}/solicitud-datos?negocio=${b.slug}`} className="mt-2 block text-muted hover:underline">{t.correct}</Link>
          </section>
          {b.sources.some((s) => s.kind === "osm") && <p className="text-xs text-muted">{t.sourceOsm}</p>}
        </aside>
      </div>
    </article>
  );
}
