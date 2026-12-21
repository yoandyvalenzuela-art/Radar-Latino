import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireBusinessOwner } from "@/lib/supabase/session";
import { ownerAddOffer, ownerDeleteOffer } from "@/lib/owner-actions";
import { limitsFor } from "@/lib/owner-data";
import { SubmitButton } from "@/components/owner/SubmitButton";
import { Card, Input, Locked, Notice } from "@/components/owner/ui";

type Offer = { id: string; title_es: string | null; title_de: string | null; description_es: string | null; description_de: string | null; valid_from: string | null; valid_until: string | null };

export default async function OwnerOffersPage({ params, searchParams }: PageProps<"/[lang]/propietarios/negocio/[id]/promociones">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { ok, error } = await searchParams;
  const { supabase } = await requireBusinessOwner(lang, id);
  const t = (await getDictionary(lang)).owner;
  const [{ data }, limits] = await Promise.all([
    supabase.from("offers").select("id, title_es, title_de, description_es, description_de, valid_from, valid_until").eq("business_id", id).order("created_at", { ascending: false }),
    limitsFor(supabase, id),
  ]);
  const offers = (data ?? []) as Offer[];
  const today = new Date().toISOString().slice(0, 10);
  const active = offers.filter((o) => !o.valid_until || o.valid_until >= today).length;
  const plans = `/${lang}/propietarios/negocio/${id}/plan`;
  const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(lang === "de" ? "de-DE" : "es-ES");

  return (
    <div className="space-y-6">
      <Notice t={t} ok={ok} error={error} />
      {limits.max_offers === 0 ? (
        <Locked text={t.proOnly} href={plans} cta={t.seePlans} />
      ) : (
        <p className="text-muted">{fill(t.offersIntro, { max: limits.max_offers })}</p>
      )}
      <Card>
        <ul className="space-y-3">
          {offers.map((o) => {
            const expired = !!o.valid_until && o.valid_until < today;
            return (
              <li key={o.id} className={`flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-sand p-4 ${expired ? "opacity-60" : ""}`}>
                <div>
                  <p className="font-semibold">{(lang === "de" ? o.title_de ?? o.title_es : o.title_es ?? o.title_de) ?? ""}</p>
                  {(o.description_es || o.description_de) && <p className="text-sm">{lang === "de" ? o.description_de ?? o.description_es : o.description_es ?? o.description_de}</p>}
                  <p className="text-xs text-muted">
                    {[o.valid_from && `${t.from} ${fmt(o.valid_from)}`, o.valid_until && `${t.until} ${fmt(o.valid_until)}`].filter(Boolean).join(" · ")}
                    {expired && ` · ${t.expired}`}
                  </p>
                </div>
                <form action={ownerDeleteOffer}>
                  <input type="hidden" name="lang" value={lang} />
                  <input type="hidden" name="business_id" value={id} />
                  <input type="hidden" name="offer_id" value={o.id} />
                  <SubmitButton label={t.delete} variant="link" />
                </form>
              </li>
            );
          })}
          {!offers.length && <li className="text-sm text-muted">{t.noOffers}</li>}
        </ul>
      </Card>
      {limits.max_offers > 0 && active < limits.max_offers && (
        <form action={ownerAddOffer} className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand">
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="business_id" value={id} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="title_es" label={t.offerTitleEs} maxLength={120} required={lang === "es"} />
            <Input name="title_de" label={t.offerTitleDe} maxLength={120} required={lang === "de"} />
            <Input name="description_es" label={t.offerDescEs} maxLength={300} />
            <Input name="description_de" label={t.offerDescDe} maxLength={300} />
            <Input name="valid_from" label={t.from} type="date" />
            <Input name="valid_until" label={t.until} type="date" />
          </div>
          <SubmitButton label={t.addOffer} pendingLabel={t.saving} />
        </form>
      )}
      {limits.max_offers > 0 && active >= limits.max_offers && <Locked text={t.offerLimit} href={plans} cta={t.seePlans} />}
    </div>
  );
}
