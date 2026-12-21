import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireBusinessOwner } from "@/lib/supabase/session";
import { TabNav } from "@/components/owner/TabNav";

export default async function ManageLayout({ children, params }: LayoutProps<"/[lang]/propietarios/negocio/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { supabase } = await requireBusinessOwner(lang, id);
  const t = (await getDictionary(lang)).owner;
  const { data: b } = await supabase.from("businesses").select("name, slug, status, plan").eq("id", id).single();
  if (!b) notFound();
  const base = `/${lang}/propietarios/negocio/${id}`;
  return (
    <div className="space-y-6">
      <Link href={`/${lang}/propietarios`} className="text-sm hover:underline">{t.back}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">{b.name}</h1>
        <div className="flex items-center gap-3 text-sm">
          <span className="rounded-full bg-sun/30 px-3 py-1 font-bold text-forest">{t.plan}: {t.planNames[b.plan as "free" | "pro" | "plus"]}</span>
          {b.status === "published" && <Link href={`/${lang}/negocio/${b.slug}`} className="font-semibold text-terracotta hover:underline">{t.viewPublic}</Link>}
        </div>
      </div>
      {b.status !== "published" && <p className="rounded-xl bg-sun/20 p-3 text-sm">{t.notPublished}</p>}
      <TabNav base={base} tabs={[
        { href: "", label: t.tabs.data },
        { href: "/fotos", label: t.tabs.photos },
        { href: "/promociones", label: t.tabs.offers },
        { href: "/estadisticas", label: t.tabs.stats },
        { href: "/plan", label: t.tabs.plan },
      ]} />
      {children}
    </div>
  );
}
