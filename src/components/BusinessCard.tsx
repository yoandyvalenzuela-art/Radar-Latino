import Link from "next/link";
import { MapPin } from "lucide-react";
import type { BusinessCard as Card } from "@/lib/data";
import type { Dictionary } from "@/i18n/dictionaries";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/config";

export function BusinessCard({ b, lang, dict }: { b: Card; lang: Locale; dict: Dictionary }) {
  return (
    <article className="flex flex-col rounded-3xl bg-white p-5 ring-1 ring-sand transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-bold">
          {/* La página de ficha llega en la etapa 2; hasta entonces el enlace lleva a la búsqueda del negocio. */}
          <Link href={`/${lang}/buscar?q=${encodeURIComponent(b.name)}`} className="hover:underline">
            {b.name}
          </Link>
        </h3>
        {b.plan !== "free" && (
          <span className="rounded-full bg-sun/30 px-2 py-0.5 text-xs font-bold text-forest">{dict.plans[b.plan]}</span>
        )}
      </div>
      <p className="mt-2 flex items-center gap-1 text-sm text-muted">
        <MapPin className="h-4 w-4" aria-hidden="true" />
        {[b.postal_code, b.city].filter(Boolean).join(" ")}
        {b.distance_km != null && <span> · {fill(dict.search.distance, { km: b.distance_km.toFixed(1) })}</span>}
      </p>
    </article>
  );
}
