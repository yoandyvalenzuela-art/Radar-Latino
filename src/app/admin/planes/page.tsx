import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";
import { savePlanPrices } from "@/lib/admin-actions";
import { readLimits } from "@/lib/owner-form";

const NUMBERS = [["max_photos", "Fotos máximas"], ["max_offers", "Promociones activas"]] as const;
const FLAGS = [
  ["extended_profile", "Historia y productos"],
  ["social_links", "Redes sociales"],
  ["stats", "Estadísticas de visitas y clics"],
  ["contact_stats", "Estadísticas de mensajes"],
] as const;
const NAMES = { free: "Gratis", pro: "PRO", plus: "PLUS" } as const;

export default async function PlansPage({ searchParams }: PageProps<"/admin/planes">) {
  const { supabase } = await requireAdmin();
  const { guardado } = await searchParams;
  const { data: plans } = await supabase.from("plans").select("*").order("monthly_price_cents");
  const price = (code: string) => ((plans?.find((p) => p.code === code)?.monthly_price_cents ?? 0) / 100).toFixed(2);
  const limits = (code: string) => readLimits(plans?.find((p) => p.code === code)?.limits);
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <h1 className="text-3xl font-extrabold">Planes y precios</h1>
      <p className="text-sm text-muted">Precios mensuales orientativos. Los cobros con Stripe llegan en la etapa 6; hasta entonces nadie paga nada y el plan de cada negocio lo cambias tú en su ficha.</p>
      {guardado && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-900">Planes guardados.</p>}
      <form key={JSON.stringify(plans)} action={savePlanPrices} className="space-y-6 rounded-3xl bg-white p-6 ring-1 ring-sand">
        <div className="flex flex-wrap gap-6">
          <label className="block text-sm font-semibold">RADAR LATINO PRO (€/mes)<input name="pro" inputMode="decimal" defaultValue={price("pro")} className="mt-1 block w-40 rounded-xl border border-sand px-3 py-2" /></label>
          <label className="block text-sm font-semibold">RADAR LATINO PLUS (€/mes)<input name="plus" inputMode="decimal" defaultValue={price("plus")} className="mt-1 block w-40 rounded-xl border border-sand px-3 py-2" /></label>
        </div>
        <div className="overflow-x-auto">
          <h2 className="mb-2 font-bold">Qué incluye cada plan en el panel del propietario</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-muted"><tr><th className="p-2"></th>{(["free", "pro", "plus"] as const).map((c) => <th key={c} className="p-2">{NAMES[c]}</th>)}</tr></thead>
            <tbody>
              {NUMBERS.map(([k, label]) => (
                <tr key={k} className="border-t border-sand">
                  <td className="p-2">{label}</td>
                  {(["free", "pro", "plus"] as const).map((c) => (
                    <td key={c} className="p-2">
                      <input aria-label={`${label} ${NAMES[c]}`} name={`${c}_${k}`} type="number" min={0} max={100} defaultValue={limits(c)[k]} className="w-20 rounded-xl border border-sand px-2 py-1" />
                    </td>
                  ))}
                </tr>
              ))}
              {FLAGS.map(([k, label]) => (
                <tr key={k} className="border-t border-sand">
                  <td className="p-2">{label}</td>
                  {(["free", "pro", "plus"] as const).map((c) => (
                    <td key={c} className="p-2"><input aria-label={`${label} ${NAMES[c]}`} name={`${c}_${k}`} type="checkbox" defaultChecked={limits(c)[k]} className="h-4 w-4 accent-terracotta" /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted">Si bajas un límite, los negocios conservan lo que ya tenían (fotos, textos), pero no pueden añadir más.</p>
        </div>
        <button className="rounded-full bg-terracotta px-5 py-2.5 font-semibold text-white">Guardar planes</button>
      </form>
    </div>
  );
}
