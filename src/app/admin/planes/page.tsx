import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";
import { savePlanPrices } from "@/lib/admin-actions";

export default async function PlansPage({ searchParams }: PageProps<"/admin/planes">) {
  const { supabase } = await requireAdmin();
  const { guardado } = await searchParams;
  const { data: plans } = await supabase.from("plans").select("*").order("monthly_price_cents");
  const price = (code: string) => ((plans?.find((p) => p.code === code)?.monthly_price_cents ?? 0) / 100).toFixed(2);
  return (
    <div className="max-w-xl space-y-6">
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <h1 className="text-3xl font-extrabold">Planes y precios</h1>
      <p className="text-sm text-muted">Precios mensuales orientativos. Los cobros con Stripe llegan en la etapa 6; hasta entonces nadie paga nada.</p>
      {guardado && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-900">Precios guardados.</p>}
      <form action={savePlanPrices} className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand">
        <label className="block text-sm font-semibold">RADAR LATINO PRO (€/mes)<input name="pro" inputMode="decimal" defaultValue={price("pro")} className="mt-1 block w-40 rounded-xl border border-sand px-3 py-2" /></label>
        <label className="block text-sm font-semibold">RADAR LATINO PLUS (€/mes)<input name="plus" inputMode="decimal" defaultValue={price("plus")} className="mt-1 block w-40 rounded-xl border border-sand px-3 py-2" /></label>
        <button className="rounded-full bg-terracotta px-5 py-2.5 font-semibold text-white">Guardar precios</button>
      </form>
    </div>
  );
}
