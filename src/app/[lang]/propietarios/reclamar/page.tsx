import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireOwner } from "@/lib/supabase/session";
import { getBusiness, searchBusinesses } from "@/lib/data";
import { ownerClaim } from "@/lib/owner-actions";
import { maskEmail, maskPhone } from "@/lib/owner-form";
import { SubmitButton } from "@/components/owner/SubmitButton";
import { Input, LinkedText, Notice, TextArea } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/reclamar">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.claimTitle };
}

export default async function OwnerClaimPage({ params, searchParams }: PageProps<"/[lang]/propietarios/reclamar">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { q, negocio, error } = await searchParams;
  const slug = typeof negocio === "string" && /^[a-z0-9-]{1,80}$/.test(negocio) ? negocio : null;
  await requireOwner(lang, `/${lang}/propietarios/reclamar${slug ? `?negocio=${slug}` : ""}`);
  const t = (await getDictionary(lang)).owner;
  const query = typeof q === "string" ? q.trim().slice(0, 80) : "";
  const results = !slug && query.length >= 2 ? (await searchBusinesses({ q: query })).slice(0, 10) : [];
  const b = slug ? await getBusiness(slug, lang) : null;

  return (
    <div className="space-y-6">
      <Link href={`/${lang}/propietarios`} className="text-sm hover:underline">{t.back}</Link>
      <h1 className="text-3xl font-extrabold">{b ? fill(t.claimFor, { name: b.name }) : t.claimTitle}</h1>
      <Notice t={t} error={error} />

      {!b && (
        <>
          <p className="text-muted">{t.claimIntro}</p>
          <form className="flex flex-wrap gap-2" role="search">
            <label htmlFor="q" className="sr-only">{t.searchPlaceholder}</label>
            <input id="q" name="q" defaultValue={query} placeholder={t.searchPlaceholder} maxLength={80}
              className="min-w-0 flex-1 rounded-full border border-sand bg-white px-4 py-3 outline-none focus:border-terracotta" />
            <button className="rounded-full bg-forest px-5 py-3 font-semibold text-cream">{t.search}</button>
          </form>
          {query.length >= 2 && (
            <ul className="space-y-2">
              {results.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-sand">
                  <div>
                    <p className="font-semibold">{r.name}</p>
                    <p className="text-sm text-muted">{[r.postal_code, r.city].filter(Boolean).join(" ")}</p>
                  </div>
                  <Link href={`/${lang}/propietarios/reclamar?negocio=${r.slug}`} className="rounded-full bg-terracotta px-4 py-2 text-sm font-semibold text-white">{t.select}</Link>
                </li>
              ))}
              {!results.length && (
                <li className="rounded-2xl bg-white p-4 ring-1 ring-sand">
                  {t.noResults}{" "}
                  <Link href={`/${lang}/anadir-negocio`} className="font-semibold text-terracotta hover:underline">{t.proposeIt}</Link>
                </li>
              )}
            </ul>
          )}
        </>
      )}

      {slug && !b && <p className="rounded-2xl bg-white p-4 ring-1 ring-sand">{t.noResults}</p>}

      {b && (
        <form action={ownerClaim} className="space-y-5 rounded-3xl bg-white p-6 ring-1 ring-sand">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="business_id" value={b.id} />
          <input type="hidden" name="slug" value={b.slug} />
          <p className="text-sm text-muted">{[b.street_address, b.postal_code, b.city].filter(Boolean).join(", ")}</p>
          <fieldset className="space-y-3">
            <legend className="font-semibold">{t.method}</legend>
            {b.email && (
              <label className="flex items-start gap-3 rounded-2xl border border-sand p-3">
                <input type="radio" name="method" value="business_email" defaultChecked required className="mt-1 accent-terracotta" />
                <span><span className="font-semibold">{fill(t.methodEmail, { email: maskEmail(b.email) })}</span><br /><span className="text-sm text-muted">{t.methodEmailHelp}</span></span>
              </label>
            )}
            {(b.phone || b.whatsapp) && (
              <label className="flex items-start gap-3 rounded-2xl border border-sand p-3">
                <input type="radio" name="method" value="phone_call" defaultChecked={!b.email} required className="mt-1 accent-terracotta" />
                <span><span className="font-semibold">{fill(t.methodPhone, { phone: maskPhone((b.phone ?? b.whatsapp)!) })}</span><br /><span className="text-sm text-muted">{t.methodPhoneHelp}</span></span>
              </label>
            )}
            <label className="flex items-start gap-3 rounded-2xl border border-sand p-3">
              <input type="radio" name="method" value="other" defaultChecked={!b.email && !b.phone && !b.whatsapp} required className="mt-1 accent-terracotta" />
              <span><span className="font-semibold">{t.methodOther}</span><br /><span className="text-sm text-muted">{t.methodOtherHelp}</span></span>
            </label>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="role" label={t.role} placeholder={t.rolePlaceholder} maxLength={80} />
            <Input name="phone" label={t.phone} type="tel" autoComplete="tel" maxLength={40} />
          </div>
          <TextArea name="message" label={t.message} maxLength={2000} rows={3} />
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="privacy" required className="mt-1 h-4 w-4 accent-terracotta" />
            <LinkedText text={t.claimPrivacy} href={`/${lang}/privacidad`} />
          </label>
          <SubmitButton label={t.sendClaim} pendingLabel={t.saving} />
        </form>
      )}
    </div>
  );
}
