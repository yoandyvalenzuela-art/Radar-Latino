import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/session";

export default async function StatsPage({ searchParams }: PageProps<"/admin/estadisticas">) {
  const { supabase } = await requireAdmin();
  const { dias } = await searchParams;
  const days = [7, 30, 90].includes(Number(dias)) ? Number(dias) : 30;
  const { data } = await supabase.rpc("admin_stats", { p_days: days });
  const rows = (data ?? []) as { business_id: string; name: string; slug: string; views: number; clicks: number; messages: number }[];
  const total = rows.reduce((t, r) => ({ views: t.views + Number(r.views), clicks: t.clicks + Number(r.clicks), messages: t.messages + Number(r.messages) }), { views: 0, clicks: 0, messages: 0 });
  const csv = ["negocio,visitas,clics,mensajes", ...rows.map((r) => `"${r.name.replace(/"/g, '""')}",${r.views},${r.clicks},${r.messages}`)].join("\n");
  return (
    <div className="space-y-6">
      <Link href="/admin" className="text-sm hover:underline">← Panel</Link>
      <h1 className="text-3xl font-extrabold">Estadísticas</h1>
      <div className="flex gap-2 text-sm">
        {[7, 30, 90].map((d) => (
          <Link key={d} href={`/admin/estadisticas?dias=${d}`} className={`rounded-full px-3 py-1 ring-1 ring-sand ${d === days ? "bg-forest text-cream" : "bg-white"}`}>{d} días</Link>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[["Visitas a fichas", total.views], ["Clics de contacto", total.clicks], ["Mensajes enviados", total.messages]].map(([l, v]) => (
          <div key={l} className="rounded-3xl bg-white p-5 ring-1 ring-sand"><p className="text-sm text-muted">{l}</p><p className="text-4xl font-extrabold">{v}</p></div>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-sand">
        <table className="w-full text-sm">
          <thead className="text-left text-muted"><tr><th className="p-3">Negocio</th><th className="p-3">Visitas</th><th className="p-3">Clics</th><th className="p-3">Mensajes</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.business_id} className="border-t border-sand">
                <td className="p-3"><Link href={`/admin/negocios/${r.business_id}`} className="font-semibold hover:underline">{r.name}</Link></td>
                <td className="p-3">{r.views}</td><td className="p-3">{r.clicks}</td><td className="p-3">{r.messages}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="p-3 text-muted">Aún no hay negocios publicados.</td></tr>}
          </tbody>
        </table>
      </div>
      <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`radar-latino-estadisticas-${days}d.csv`} className="inline-block rounded-full border border-sand bg-white px-4 py-2 text-sm hover:bg-sand">Descargar CSV</a>
      <p className="text-xs text-muted">Sin cookies ni direcciones IP: solo recuentos por día y tipo de clic.</p>
    </div>
  );
}
