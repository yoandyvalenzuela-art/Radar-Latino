import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireBusinessOwner } from "@/lib/supabase/session";
import { limitsFor } from "@/lib/owner-data";
import { statsCsv } from "@/lib/owner-form";
import { Card, Locked } from "@/components/owner/ui";

type Day = { day: string; views: number; clicks: number; messages: number | null };

export default async function OwnerStatsPage({ params, searchParams }: PageProps<"/[lang]/propietarios/negocio/[id]/estadisticas">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { dias } = await searchParams;
  const days = [7, 30, 90].includes(Number(dias)) ? Number(dias) : 30;
  const { supabase } = await requireBusinessOwner(lang, id);
  const t = (await getDictionary(lang)).owner;
  const limits = await limitsFor(supabase, id);
  const base = `/${lang}/propietarios/negocio/${id}`;
  if (!limits.stats) return <Locked text={t.statsLocked} href={`${base}/plan`} cta={t.seePlans} />;

  const [{ data: daily }, { data: kinds }, { data: biz }] = await Promise.all([
    supabase.rpc("owner_stats", { p_business: id, p_days: days }),
    supabase.rpc("owner_clicks_by_kind", { p_business: id, p_days: days }),
    supabase.from("businesses").select("slug").eq("id", id).single(),
  ]);
  const rows = ((daily ?? []) as Day[]).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks), messages: r.messages === null ? null : Number(r.messages) }));
  const total = rows.reduce((a, r) => ({ views: a.views + r.views, clicks: a.clicks + r.clicks, messages: a.messages + (r.messages ?? 0) }), { views: 0, clicks: 0, messages: 0 });
  const csv = statsCsv(rows, { date: t.date, views: t.views, clicks: t.clicks, messages: t.messages });
  const tiles: [string, number][] = [[t.views, total.views], [t.clicks, total.clicks], ...(limits.contact_stats ? [[t.messages, total.messages] as [string, number]] : [])];

  return (
    <div className="space-y-6">
      <p className="text-muted">{t.statsIntro}</p>
      <div className="flex gap-2 text-sm">
        {[7, 30, 90].map((d) => (
          <Link key={d} href={`${base}/estadisticas?dias=${d}`} aria-current={d === days ? "true" : undefined}
            className={`rounded-full px-3 py-1 ring-1 ring-sand ${d === days ? "bg-forest text-cream" : "bg-white"}`}>
            {fill(t.days, { n: d })}
          </Link>
        ))}
      </div>
      <div className={`grid gap-4 ${tiles.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-3xl bg-white p-5 ring-1 ring-sand">
            <p className="text-sm text-muted">{label}</p>
            <p className="text-4xl font-extrabold">{value}</p>
          </div>
        ))}
      </div>
      {!limits.contact_stats && <Locked text={`${t.messages}: ${t.plusOnly}`} href={`${base}/plan`} cta={t.seePlans} />}
      <Card>
        <h2 className="text-lg font-bold">{t.byKind}</h2>
        <ul className="divide-y divide-sand text-sm">
          {((kinds ?? []) as { kind: string; clicks: number }[]).map((k) => (
            <li key={k.kind} className="flex justify-between py-2">
              <span>{t.kinds[k.kind as keyof typeof t.kinds] ?? k.kind}</span>
              <strong>{Number(k.clicks)}</strong>
            </li>
          ))}
          {!kinds?.length && <li className="py-2 text-muted">{t.noData}</li>}
        </ul>
      </Card>
      <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`} download={`radar-latino-${biz?.slug ?? "estadisticas"}-${days}d.csv`}
        className="inline-block rounded-full border border-sand bg-white px-4 py-2 text-sm font-semibold hover:bg-sand">
        {t.download}
      </a>
    </div>
  );
}
