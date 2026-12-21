import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireBusinessOwner } from "@/lib/supabase/session";
import { ownerCoverPhoto, ownerDeletePhoto, ownerUploadPhoto } from "@/lib/owner-actions";
import { limitsFor } from "@/lib/owner-data";
import { photoUrl } from "@/lib/photos";
import { SubmitButton } from "@/components/owner/SubmitButton";
import { Card, Input, Locked, Notice } from "@/components/owner/ui";

type Photo = { id: string; storage_path: string; sort_order: number; alt_es: string | null; alt_de: string | null };

export default async function OwnerPhotosPage({ params, searchParams }: PageProps<"/[lang]/propietarios/negocio/[id]/fotos">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { ok, error } = await searchParams;
  const { supabase } = await requireBusinessOwner(lang, id);
  const t = (await getDictionary(lang)).owner;
  const [{ data }, limits] = await Promise.all([
    supabase.from("photos").select("id, storage_path, sort_order, alt_es, alt_de").eq("business_id", id).order("sort_order").order("created_at"),
    limitsFor(supabase, id),
  ]);
  const photos = (data ?? []) as Photo[];
  const full = photos.length >= limits.max_photos;
  const hidden = (name: string, value: string) => <input type="hidden" name={name} value={value} />;

  return (
    <div className="space-y-6">
      <Notice t={t} ok={ok} error={error} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-muted">{fill(t.photosIntro, { max: limits.max_photos })}</p>
          <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold">{fill(t.photosUsed, { used: photos.length, max: limits.max_photos })}</span>
        </div>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {photos.map((p, i) => (
            <li key={p.id} className="space-y-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(p.storage_path)} alt={(lang === "de" ? p.alt_de : p.alt_es) ?? ""} className="aspect-[4/3] w-full rounded-2xl object-cover" />
              <div className="flex flex-wrap items-center gap-3 text-sm">
                {i === 0 ? (
                  <span className="rounded-full bg-forest px-2 py-0.5 text-xs font-bold text-cream">{t.cover}</span>
                ) : (
                  <form action={ownerCoverPhoto}>{hidden("lang", lang)}{hidden("business_id", id)}{hidden("photo_id", p.id)}
                    <button className="font-semibold text-forest hover:underline">{t.makeCover}</button>
                  </form>
                )}
                <form action={ownerDeletePhoto}>{hidden("lang", lang)}{hidden("business_id", id)}{hidden("photo_id", p.id)}
                  <SubmitButton label={t.delete} variant="link" />
                </form>
              </div>
            </li>
          ))}
        </ul>
        {!photos.length && <p className="text-sm text-muted">{t.noPhotos}</p>}
      </Card>

      {full ? (
        <Locked text={t.photoLimit} href={`/${lang}/propietarios/negocio/${id}/plan`} cta={t.seePlans} />
      ) : (
        <form action={ownerUploadPhoto} className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand">
          {hidden("lang", lang)}{hidden("business_id", id)}
          <div>
            <label htmlFor="photo" className="text-sm font-semibold">{t.photo}</label>
            <input id="photo" type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="mt-1 block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-sand file:px-4 file:py-2 file:font-semibold" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="alt_es" label={t.altEs} maxLength={200} />
            <Input name="alt_de" label={t.altDe} maxLength={200} />
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="rights" required className="mt-1 h-4 w-4 accent-terracotta" />
            {t.rights}
          </label>
          <SubmitButton label={t.upload} pendingLabel={t.uploading} />
        </form>
      )}
    </div>
  );
}
