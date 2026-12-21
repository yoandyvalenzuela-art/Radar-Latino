"use client";

import { useActionState, type ReactNode } from "react";
import { saveBusiness, type AdminFormState } from "@/lib/admin-actions";

export type EditorInitial = {
  id?: string; name?: string; slug?: string; status?: string; city_id?: number | null; postal_code?: string | null;
  street_address?: string | null; show_address?: boolean; service_area?: string | null; lat?: number | null; lng?: number | null;
  phone?: string | null; whatsapp?: string | null; website?: string | null; email?: string | null;
  online_shop_url?: string | null; booking_url?: string | null; social_links?: Record<string, string>;
  languages?: string[]; visibility_level?: number | null; category_ids?: number[];
  translations?: Record<string, { description?: string | null; story?: string | null; products_services?: string | null }>;
  hours?: { weekday: number; opens: string; closes: string }[]; submission_id?: string; description_hint?: string | null;
  candidate_id?: string; source_kind?: string; source_url?: string; duplicates?: { id: string; name: string; reason: string }[];
};
type Cat = { id: number; name: string; children: { id: number; name: string }[] };

const ERR: Record<string, string> = {
  required: "Obligatorio.", invalid: "Formato no válido.", both: "Indica latitud y longitud.",
  publish_needs_category: "Para publicar, elige al menos una categoría.", publish_needs_city: "Para publicar, elige la ciudad.",
  publish_needs_source: "Para publicar, indica de dónde salen los datos.",
};
const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const input = "mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2";

function F({ label, name, errors, children, hint }: { label: string; name: string; errors?: Record<string, string>; children: ReactNode; hint?: string }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {errors?.[name] && <p className="mt-1 text-sm text-red-700">{ERR[errors[name]] ?? errors[name]}</p>}
    </div>
  );
}

export function BusinessEditor({ initial, cities, categories }: { initial: EditorInitial; cities: { id: number; name: string }[]; categories: Cat[] }) {
  const [state, action, pending] = useActionState(saveBusiness, { status: "idle" } as AdminFormState);
  const e = state.errors;
  const t = initial.translations ?? {};
  const hours = new Map((initial.hours ?? []).map((h) => [h.weekday, h]));
  const sel = new Set(initial.category_ids ?? []);
  const langs = new Set(initial.languages ?? ["es"]);
  const box = "space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand";

  return (
    <form action={action} className="space-y-6">
      {state.status !== "idle" && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.message ?? "Revisa los campos marcados."}</p>
      )}
      <input type="hidden" name="id" value={initial.id ?? ""} />
      <input type="hidden" name="submission_id" value={initial.submission_id ?? ""} />
      <input type="hidden" name="candidate_id" value={initial.candidate_id ?? ""} />
      {initial.duplicates && initial.duplicates.length > 0 && (
        <div role="status" className="rounded-xl bg-sun/30 p-4 text-sm">
          <p className="font-semibold">Posibles duplicados:</p>
          <ul className="mt-1 list-disc pl-5">
            {initial.duplicates.map((d) => <li key={d.id}><a href={`/admin/negocios/${d.id}`} className="underline">{d.name}</a> ({d.reason})</li>)}
          </ul>
        </div>
      )}

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Datos básicos</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Nombre comercial *" name="name" errors={e}><input id="name" name="name" defaultValue={initial.name} className={input} required /></F>
          <F label="Dirección web en Radar Latino (slug)" name="slug" errors={e} hint="Se genera del nombre si lo dejas vacío.">
            <input id="slug" name="slug" defaultValue={initial.slug} className={input} />
          </F>
          <F label="Estado *" name="status" errors={e} hint="Solo «Publicado» es visible para el público.">
            <select id="status" name="status" defaultValue={initial.status ?? "pending"} className={input}>
              <option value="pending">Pendiente de revisión</option>
              <option value="published">Publicado</option>
              <option value="rejected">Rechazado</option>
              <option value="withdrawn">Retirado</option>
            </select>
          </F>
          <F label="Nivel de visibilidad digital" name="visibility_level" errors={e} hint="Interno. 1 = muy limitada, 4 = consolidada.">
            <select id="visibility_level" name="visibility_level" defaultValue={initial.visibility_level ?? ""} className={input}>
              <option value="">Sin evaluar</option>
              {[1, 2, 3, 4].map((n) => <option key={n} value={n}>Nivel {n}</option>)}
            </select>
          </F>
        </div>
      </fieldset>

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Categorías *</legend>
        {e?.category_ids && <p className="text-sm text-red-700">{ERR[e.category_ids]}</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <div key={c.id}>
              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" name="category_ids" value={c.id} defaultChecked={sel.has(c.id)} />{c.name}</label>
              {c.children.map((s) => (
                <label key={s.id} className="ml-6 flex items-center gap-2 text-sm"><input type="checkbox" name="category_ids" value={s.id} defaultChecked={sel.has(s.id)} />{s.name}</label>
              ))}
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Ubicación</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Ciudad" name="city_id" errors={e}>
            <select id="city_id" name="city_id" defaultValue={initial.city_id ?? ""} className={input}>
              <option value="">Elige ciudad</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </F>
          <F label="Código postal" name="postal_code" errors={e}><input id="postal_code" name="postal_code" defaultValue={initial.postal_code ?? ""} inputMode="numeric" className={input} /></F>
          <F label="Calle y número" name="street_address" errors={e}><input id="street_address" name="street_address" defaultValue={initial.street_address ?? ""} className={input} /></F>
          <F label="Zona de servicio (si trabaja a domicilio)" name="service_area" errors={e}><input id="service_area" name="service_area" defaultValue={initial.service_area ?? ""} placeholder="Stuttgart y alrededores" className={input} /></F>
          <F label="Latitud" name="lat" errors={e} hint="Para el mapa. En openstreetmap.org: clic derecho > «Mostrar dirección».">
            <input id="lat" name="lat" defaultValue={initial.lat ?? ""} inputMode="decimal" placeholder="48.7758" className={input} />
          </F>
          <F label="Longitud" name="lng" errors={e}><input id="lng" name="lng" defaultValue={initial.lng ?? ""} inputMode="decimal" placeholder="9.1829" className={input} /></F>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="show_address" defaultChecked={initial.show_address ?? true} />Mostrar la dirección exacta en la ficha</label>
      </fieldset>

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Contacto</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Teléfono comercial" name="phone" errors={e}><input id="phone" name="phone" type="tel" defaultValue={initial.phone ?? ""} className={input} /></F>
          <F label="WhatsApp" name="whatsapp" errors={e}><input id="whatsapp" name="whatsapp" type="tel" defaultValue={initial.whatsapp ?? ""} className={input} /></F>
          <F label="Email del negocio" name="email" errors={e} hint="Recibe los mensajes del formulario de contacto. Sin email, la ficha no muestra formulario.">
            <input id="email" name="email" type="email" defaultValue={initial.email ?? ""} className={input} />
          </F>
          <F label="Página web" name="website" errors={e}><input id="website" name="website" defaultValue={initial.website ?? ""} className={input} /></F>
          <F label="Tienda online" name="online_shop_url" errors={e}><input id="online_shop_url" name="online_shop_url" defaultValue={initial.online_shop_url ?? ""} className={input} /></F>
          <F label="Reservas online" name="booking_url" errors={e}><input id="booking_url" name="booking_url" defaultValue={initial.booking_url ?? ""} className={input} /></F>
          {(["instagram", "facebook", "tiktok"] as const).map((n) => (
            <F key={n} label={n[0].toUpperCase() + n.slice(1)} name={n} errors={e}>
              <input id={n} name={n} defaultValue={initial.social_links?.[n] ?? ""} placeholder={`https://${n}.com/…`} className={input} />
            </F>
          ))}
        </div>
        <div>
          <p className="text-sm font-semibold">Idiomas en los que atiende</p>
          <div className="mt-1 flex flex-wrap gap-4 text-sm">
            {[["es", "Español"], ["de", "Alemán"], ["en", "Inglés"], ["pt", "Portugués"]].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2"><input type="checkbox" name="languages" value={v} defaultChecked={langs.has(v)} />{l}</label>
            ))}
          </div>
        </div>
      </fieldset>

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Textos</legend>
        {initial.description_hint && <p className="rounded-xl bg-cream p-3 text-sm">Texto de la propuesta: {initial.description_hint}</p>}
        <div className="grid gap-4 lg:grid-cols-2">
          {(["es", "de"] as const).map((l) => (
            <div key={l} className="space-y-3">
              <p className="font-semibold">{l === "es" ? "Español" : "Alemán"}</p>
              <F label="Descripción" name={`description_${l}`}><textarea id={`description_${l}`} name={`description_${l}`} rows={3} defaultValue={t[l]?.description ?? ""} className={input} /></F>
              <F label="Conoce este negocio (historia)" name={`story_${l}`}><textarea id={`story_${l}`} name={`story_${l}`} rows={4} defaultValue={t[l]?.story ?? ""} className={input} /></F>
              <F label="Productos y servicios (uno por línea)" name={`products_${l}`}><textarea id={`products_${l}`} name={`products_${l}`} rows={4} defaultValue={t[l]?.products_services ?? ""} className={input} /></F>
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Horario</legend>
        <p className="text-sm text-muted">Deja vacíos los días que cierra.</p>
        <div className="grid gap-2">
          {DAYS.map((d, i) => (
            <div key={d} className="flex flex-wrap items-center gap-3">
              <span className="w-28 text-sm">{d}</span>
              <input aria-label={`${d} abre`} type="time" name={`opens_${i + 1}`} defaultValue={hours.get(i + 1)?.opens.slice(0, 5) ?? ""} className="rounded-xl border border-sand px-2 py-1" />
              <span>–</span>
              <input aria-label={`${d} cierra`} type="time" name={`closes_${i + 1}`} defaultValue={hours.get(i + 1)?.closes.slice(0, 5) ?? ""} className="rounded-xl border border-sand px-2 py-1" />
              {e?.[`hours_${i + 1}`] && <span className="text-sm text-red-700">Indica apertura y cierre.</span>}
            </div>
          ))}
        </div>
      </fieldset>

      <fieldset className={box}>
        <legend className="px-1 text-lg font-bold">Fuente de los datos {initial.id ? "" : "*"}</legend>
        <p className="text-sm text-muted">Obligatorio al crear: de dónde salen estos datos. Así puedes responder a cualquier solicitud de rectificación.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Tipo de fuente" name="source_kind" errors={e}>
            <select id="source_kind" name="source_kind" defaultValue={initial.source_kind ?? (initial.submission_id ? "submission" : "")} className={input}>
              <option value="">{initial.id ? "Sin cambios" : "Elige"}</option>
              <option value="owner">El propietario me dio los datos</option>
              <option value="submission">Propuesta recibida en Radar Latino</option>
              <option value="website">Web del propio negocio</option>
              <option value="osm">OpenStreetMap</option>
              <option value="google_places">Google Places (solo como pista)</option>
              <option value="manual">Otra (explica en la URL o nota)</option>
            </select>
          </F>
          <F label="Enlace o nota de la fuente" name="source_url" errors={e}><input id="source_url" name="source_url" defaultValue={initial.source_url ?? ""} className={input} /></F>
        </div>
      </fieldset>

      <button disabled={pending} className="rounded-full bg-terracotta px-6 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Guardando…" : "Guardar ficha"}
      </button>
    </form>
  );
}
