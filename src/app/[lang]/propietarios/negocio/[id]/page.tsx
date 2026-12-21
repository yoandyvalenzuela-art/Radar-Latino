import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireBusinessOwner } from "@/lib/supabase/session";
import { ownerSaveBusiness } from "@/lib/owner-actions";
import { limitsFor } from "@/lib/owner-data";
import { LANGUAGES, WEEKDAYS } from "@/lib/business-form";
import { ActionForm } from "@/components/owner/ActionForm";
import { Card, Input, Locked, TextArea } from "@/components/owner/ui";

type Tr = { locale: string; description: string | null; story: string | null; products_services: string | null };
type Hour = { weekday: number; opens: string; closes: string };

export default async function OwnerDataPage({ params }: PageProps<"/[lang]/propietarios/negocio/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { supabase } = await requireBusinessOwner(lang, id);
  const dict = await getDictionary(lang);
  const t = dict.owner;
  const [{ data: b }, limits] = await Promise.all([
    supabase.from("businesses")
      .select("id, slug, name, street_address, postal_code, show_address, service_area, phone, whatsapp, website, email, online_shop_url, booking_url, social_links, languages, cities(name), business_translations(locale, description, story, products_services), opening_hours(weekday, opens, closes)")
      .eq("id", id).single(),
    limitsFor(supabase, id),
  ]);
  if (!b) notFound();
  const tr = (l: string) => (b.business_translations as Tr[]).find((x) => x.locale === l);
  const hour = (d: number) => (b.opening_hours as Hour[]).find((h) => h.weekday === d);
  const social = (b.social_links ?? {}) as Record<string, string>;
  const plans = `/${lang}/propietarios/negocio/${id}/plan`;
  const labels: Record<string, string> = {
    phone: t.businessPhone, whatsapp: t.whatsapp, email: t.businessEmail, website: t.website, online_shop_url: t.onlineShop,
    booking_url: t.booking, instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", service_area: t.serviceArea,
    description_es: `${t.description} (${t.inSpanish})`, description_de: `${t.description} (${t.inGerman})`,
    story_es: `${t.story} (${t.inSpanish})`, story_de: `${t.story} (${t.inGerman})`,
    products_es: `${t.products} (${t.inSpanish})`, products_de: `${t.products} (${t.inGerman})`,
    ...Object.fromEntries(WEEKDAYS.map((d) => [`hours_${d}`, `${t.hoursSection}: ${dict.business.weekdays[d - 1]}`])),
  };

  return (
    <div className="space-y-6">
      <p className="text-muted">{t.dataIntro}</p>
      <Card>
        <p className="text-sm">
          <strong>{b.name}</strong> · {[b.street_address, b.postal_code, (b.cities as unknown as { name: string } | null)?.name].filter(Boolean).join(", ")}
        </p>
        <p className="text-sm text-muted">
          {t.lockedFields}{" "}
          <Link href={`/${lang}/solicitud-datos?negocio=${b.slug}`} className="font-semibold text-terracotta hover:underline">{t.requestChange}</Link>
        </p>
      </Card>

      <ActionForm action={ownerSaveBusiness} messages={t} fieldLabels={labels} submit={t.saveData} pendingLabel={t.saving}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="id" value={b.id} />
        <Card>
          <h2 className="text-lg font-bold">{t.contactSection}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="phone" label={t.businessPhone} type="tel" defaultValue={b.phone} maxLength={40} />
            <Input name="whatsapp" label={t.whatsapp} type="tel" defaultValue={b.whatsapp} maxLength={40} />
            <Input name="email" label={t.businessEmail} type="email" defaultValue={b.email} maxLength={200} />
            <Input name="website" label={t.website} defaultValue={b.website} />
            <Input name="online_shop_url" label={t.onlineShop} defaultValue={b.online_shop_url} />
            <Input name="booking_url" label={t.booking} defaultValue={b.booking_url} />
            <Input name="service_area" label={t.serviceArea} defaultValue={b.service_area} maxLength={200} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="show_address" defaultChecked={b.show_address} className="h-4 w-4 accent-terracotta" />
            {t.showAddress}
          </label>
          <fieldset>
            <legend className="text-sm font-semibold">{t.languages}</legend>
            <div className="mt-2 flex flex-wrap gap-4">
              {LANGUAGES.map((l) => (
                <label key={l} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="languages" value={l} defaultChecked={(b.languages as string[]).includes(l)} className="h-4 w-4 accent-terracotta" />
                  {dict.business.langNames[l]}
                </label>
              ))}
            </div>
          </fieldset>
        </Card>

        <Card>
          <h2 className="text-lg font-bold">{t.textsSection}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextArea name="description_es" label={`${t.description} (${t.inSpanish})`} defaultValue={tr("es")?.description} maxLength={500} rows={3} />
            <TextArea name="description_de" label={`${t.description} (${t.inGerman})`} defaultValue={tr("de")?.description} maxLength={500} rows={3} />
          </div>
          {!limits.extended_profile && <Locked text={t.proOnly} href={plans} cta={t.seePlans} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextArea name="story_es" label={`${t.story} (${t.inSpanish})`} defaultValue={tr("es")?.story} maxLength={3000} rows={6} disabled={!limits.extended_profile} />
            <TextArea name="story_de" label={`${t.story} (${t.inGerman})`} defaultValue={tr("de")?.story} maxLength={3000} rows={6} disabled={!limits.extended_profile} />
            <TextArea name="products_es" label={`${t.products} (${t.inSpanish})`} defaultValue={tr("es")?.products_services} maxLength={2000} rows={5} disabled={!limits.extended_profile} />
            <TextArea name="products_de" label={`${t.products} (${t.inGerman})`} defaultValue={tr("de")?.products_services} maxLength={2000} rows={5} disabled={!limits.extended_profile} />
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-bold">{t.socialSection}</h2>
          {!limits.social_links && <Locked text={t.proOnly} href={plans} cta={t.seePlans} />}
          <div className="grid gap-4 sm:grid-cols-3">
            {(["instagram", "facebook", "tiktok"] as const).map((net) => (
              <Input key={net} name={net} label={labels[net]} defaultValue={social[net]} disabled={!limits.social_links} />
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-bold">{t.hoursSection}</h2>
          <p className="text-sm text-muted">{t.hoursHelp}</p>
          <div className="space-y-2">
            <div aria-hidden="true" className="grid grid-cols-[7rem_1fr_1fr] gap-2 text-xs font-semibold text-muted sm:grid-cols-[9rem_10rem_10rem]">
              <span /><span>{t.opens}</span><span>{t.closes}</span>
            </div>
            {WEEKDAYS.map((d) => (
              <div key={d} className="grid grid-cols-[7rem_1fr_1fr] items-center gap-2 text-sm sm:grid-cols-[9rem_10rem_10rem]">
                <span className="font-semibold">{dict.business.weekdays[d - 1]}</span>
                <label className="sr-only" htmlFor={`opens_${d}`}>{`${dict.business.weekdays[d - 1]}: ${t.opens}`}</label>
                <input id={`opens_${d}`} name={`opens_${d}`} type="time" defaultValue={hour(d)?.opens.slice(0, 5)} title={t.opens} className="rounded-xl border border-sand px-2 py-2" />
                <label className="sr-only" htmlFor={`closes_${d}`}>{`${dict.business.weekdays[d - 1]}: ${t.closes}`}</label>
                <input id={`closes_${d}`} name={`closes_${d}`} type="time" defaultValue={hour(d)?.closes.slice(0, 5)} title={t.closes} className="rounded-xl border border-sand px-2 py-2" />
              </div>
            ))}
          </div>
        </Card>
      </ActionForm>
    </div>
  );
}
