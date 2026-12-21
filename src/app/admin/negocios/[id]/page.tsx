import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/session";
import { editorOptions } from "@/lib/admin-data";
import { addOffer, deleteOffer, deletePhoto, removeOwner, setBusinessPlan, uploadPhoto } from "@/lib/admin-actions";
import { photoUrl } from "@/lib/photos";
import { BusinessEditor, type EditorInitial } from "../BusinessEditor";

const PHOTO_MSG: Record<string, string> = {
  ok: "Foto subida.", invalida: "La foto debe ser JPG, PNG o WebP de hasta 4 MB.",
  derechos: "Confirma que tienes permiso para publicar la foto.", error: "No se pudo subir la foto.",
};

export default async function EditBusinessPage({ params, searchParams }: PageProps<"/admin/negocios/[id]">) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  const { guardado, foto, plan } = await searchParams;
  const { data: b } = await supabase
    .from("businesses")
    .select("*, business_categories(category_id), business_translations(*), opening_hours(*), photos(*), sources(*), offers(*)")
    .eq("id", id)
    .maybeSingle();
  if (!b) notFound();
  const options = await editorOptions(supabase);
  const { data: loc } = await supabase.rpc("business_coordinates", { p_id: id });
  const initial: EditorInitial = {
    ...b,
    lat: loc?.[0]?.lat ?? null,
    lng: loc?.[0]?.lng ?? null,
    category_ids: b.business_categories.map((c: { category_id: number }) => c.category_id),
    translations: Object.fromEntries(b.business_translations.map((t: { locale: string }) => [t.locale, t])),
    hours: b.opening_hours,
  };
  const { data: dups } = await supabase.rpc("find_duplicates", {
    p_name: b.name, p_phone: b.phone, p_website: b.website, p_lng: initial.lng ?? null, p_lat: initial.lat ?? null, p_exclude: b.id,
  });
  initial.duplicates = dups ?? [];
  const { data: stats } = await supabase.rpc("admin_stats", { p_days: 30 });
  const mine = (stats ?? []).find((s: { business_id: string }) => s.business_id === b.id) as { views: number; clicks: number; messages: number } | undefined;
  const { data: owners } = await supabase.rpc("admin_business_owners", { p_business: b.id });
  const photos = [...b.photos].sort((x: { sort_order: number }, y: { sort_order: number }) => x.sort_order - y.sort_order);

  return (
    <div>
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <div className="mb-6 mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">{b.name}</h1>
        {b.status === "published" && <Link href={`/es/negocio/${b.slug}`} className="font-semibold text-terracotta hover:underline">Ver ficha pública</Link>}
      </div>
      {guardado && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">Ficha guardada.</p>}
      {mine && <p className="mb-4 text-sm text-muted">Últimos 30 días: {mine.views} visitas · {mine.clicks} clics · {mine.messages} mensajes</p>}

      <section className="mb-6 space-y-3 rounded-3xl bg-white p-6 ring-1 ring-sand">
        <h2 className="text-lg font-bold">Plan y propietarios</h2>
        {plan && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-900">Plan cambiado.</p>}
        <form action={setBusinessPlan} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="business_id" value={b.id} />
          <label className="text-sm font-semibold">Plan
            <select name="plan" aria-label="Plan del negocio" defaultValue={b.plan} className="mt-1 block rounded-xl border border-sand px-3 py-2">
              <option value="free">Gratis</option><option value="pro">PRO</option><option value="plus">PLUS</option>
            </select>
          </label>
          <button className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-cream">Cambiar plan</button>
          <span className="text-xs text-muted">Sin cobros hasta la etapa 6.</span>
        </form>
        <ul className="space-y-1 text-sm">
          {(owners ?? []).map((o: { user_id: string; email: string; full_name: string | null; created_at: string }) => (
            <li key={o.user_id} className="flex flex-wrap items-center gap-3">
              <span>{o.full_name ?? "—"} · {o.email} · desde {new Date(o.created_at).toLocaleDateString("es-ES")}</span>
              <form action={removeOwner}>
                <input type="hidden" name="business_id" value={b.id} />
                <input type="hidden" name="user_id" value={o.user_id} />
                <button className="text-xs text-red-700 hover:underline">Quitar acceso</button>
              </form>
            </li>
          ))}
          {!owners?.length && <li className="text-muted">Nadie gestiona esta ficha todavía.</li>}
        </ul>
      </section>

      <section className="mb-6 space-y-3 rounded-3xl bg-white p-6 ring-1 ring-sand">
        <h2 className="text-lg font-bold">Promociones</h2>
        <ul className="space-y-2 text-sm">
          {b.offers.map((o: { id: string; title_es: string | null; title_de: string | null; valid_until: string | null }) => (
            <li key={o.id} className="flex flex-wrap items-center gap-3">
              <span className="font-semibold">{o.title_es ?? o.title_de}</span>
              {o.title_de && <span className="text-muted">/ {o.title_de}</span>}
              {o.valid_until && <span className="text-muted">hasta {o.valid_until}</span>}
              <form action={deleteOffer}><input type="hidden" name="offer_id" value={o.id} /><input type="hidden" name="business_id" value={b.id} /><button className="text-xs text-red-700 hover:underline">Borrar</button></form>
            </li>
          ))}
          {!b.offers.length && <li className="text-muted">Sin promociones.</li>}
        </ul>
        <form action={addOffer} className="grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="business_id" value={b.id} />
          <input name="title_es" placeholder="Título (ES)" required className="rounded-xl border border-sand px-3 py-2" />
          <input name="title_de" placeholder="Titel (DE)" className="rounded-xl border border-sand px-3 py-2" />
          <input name="description_es" placeholder="Detalle (ES)" className="rounded-xl border border-sand px-3 py-2" />
          <input name="description_de" placeholder="Details (DE)" className="rounded-xl border border-sand px-3 py-2" />
          <label className="text-sm">Desde <input type="date" name="valid_from" className="rounded-xl border border-sand px-2 py-1" /></label>
          <label className="text-sm">Hasta <input type="date" name="valid_until" className="rounded-xl border border-sand px-2 py-1" /></label>
          <button className="w-fit rounded-full bg-forest px-4 py-2 text-sm font-semibold text-cream">Añadir promoción</button>
        </form>
      </section>

      <section className="mb-6 space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand">
        <h2 className="text-lg font-bold">Fotos</h2>
        {typeof foto === "string" && PHOTO_MSG[foto] && <p role="status" className="rounded-xl bg-cream p-3 text-sm">{PHOTO_MSG[foto]}</p>}
        <div className="flex flex-wrap gap-3">
          {photos.map((p: { id: string; storage_path: string; alt_es: string | null }) => (
            <form key={p.id} action={deletePhoto} className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(p.storage_path)} alt={p.alt_es ?? ""} className="h-28 w-40 rounded-xl object-cover" />
              <input type="hidden" name="photo_id" value={p.id} />
              <input type="hidden" name="business_id" value={b.id} />
              <button className="text-xs text-red-700 hover:underline">Borrar</button>
            </form>
          ))}
          {!photos.length && <p className="text-sm text-muted">Sin fotos todavía.</p>}
        </div>
        <form action={uploadPhoto} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="business_id" value={b.id} />
          <label className="text-sm font-semibold">Foto (JPG, PNG o WebP, máx. 4 MB)
            <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="mt-1 block text-sm" />
          </label>
          <label className="text-sm font-semibold">Descripción (ES)<input name="alt_es" className="mt-1 block rounded-xl border border-sand px-2 py-1" /></label>
          <label className="text-sm font-semibold">Beschreibung (DE)<input name="alt_de" className="mt-1 block rounded-xl border border-sand px-2 py-1" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="rights" required />Tengo permiso del negocio para publicarla</label>
          <button className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-cream">Subir foto</button>
        </form>
      </section>

      <BusinessEditor initial={initial} cities={options.cities} categories={options.categories} />

      <section className="mt-6 rounded-3xl bg-white p-6 text-sm ring-1 ring-sand">
        <h2 className="text-lg font-bold">Fuentes registradas</h2>
        <ul className="mt-2 list-disc pl-5">
          {b.sources.map((s: { id: string; kind: string; url: string | null; retrieved_at: string }) => (
            <li key={s.id}>{s.kind} · {s.url ?? "sin enlace"} · {new Date(s.retrieved_at).toLocaleDateString("es-ES")}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
