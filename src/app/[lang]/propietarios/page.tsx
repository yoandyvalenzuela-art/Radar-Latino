import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Store } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireOwner } from "@/lib/supabase/session";
import { ownerSignOut } from "@/lib/owner-actions";
import { Notice } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.metaTitle };
}

type Biz = { id: string; name: string; slug: string; status: string; plan: "free" | "pro" | "plus"; cities: { name: string } | null };
type Claim = { id: string; business_name: string; status: string; verification_method: string | null; email_verified_at: string | null; created_at: string };

export default async function OwnerDashboard({ params, searchParams }: PageProps<"/[lang]/propietarios">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { ok, error } = await searchParams;
  const { supabase, user } = await requireOwner(lang);
  const t = (await getDictionary(lang)).owner;

  const [{ data: profile }, { data: owned }, { data: claims }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.from("business_owners").select("business_id").eq("user_id", user.id).eq("verified", true),
    supabase.from("claims").select("id, business_name, status, verification_method, email_verified_at, created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
  ]);
  const ids = (owned ?? []).map((o) => o.business_id);
  const { data: businesses } = ids.length
    ? await supabase.from("businesses").select("id, name, slug, status, plan, cities(name)").in("id", ids).order("name")
    : { data: [] };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{fill(t.hello, { name: profile?.full_name || user.email || "" })}</h1>
          <p className="mt-1 text-muted">{t.dashboardIntro}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={`/${lang}/propietarios/cuenta`} className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">{t.account}</Link>
          <form action={ownerSignOut}>
            <input type="hidden" name="lang" value={lang} />
            <button className="rounded-full border border-sand px-3 py-1.5 hover:bg-sand">{t.logout}</button>
          </form>
        </div>
      </div>
      <Notice t={t} ok={ok} error={error} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{t.myBusinesses}</h2>
          <Link href={`/${lang}/propietarios/reclamar`} className="rounded-full bg-terracotta px-4 py-2 text-sm font-semibold text-white hover:bg-terracotta-dark">{t.claimCta}</Link>
        </div>
        {(businesses as Biz[] | null)?.map((b) => (
          <article key={b.id} className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 ring-1 ring-sand">
            <div className="flex items-center gap-3">
              <Store className="h-8 w-8 text-forest" aria-hidden="true" />
              <div>
                <h3 className="text-lg font-bold">{b.name}</h3>
                <p className="text-sm text-muted">
                  {b.cities?.name ?? ""} · {t.plan}: <strong>{t.planNames[b.plan]}</strong> · {t.statusNames[b.status as keyof typeof t.statusNames] ?? b.status}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              {b.status === "published" && <Link href={`/${lang}/negocio/${b.slug}`} className="rounded-full border border-sand px-3 py-2 hover:bg-sand">{t.viewPublic}</Link>}
              <Link href={`/${lang}/propietarios/negocio/${b.id}`} className="rounded-full bg-forest px-4 py-2 font-semibold text-cream">{t.manage}</Link>
            </div>
          </article>
        ))}
        {!businesses?.length && <p className="rounded-3xl bg-white p-5 text-muted ring-1 ring-sand">{t.noBusinesses}</p>}
      </section>

      {(claims as Claim[] | null)?.length ? (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t.myClaims}</h2>
          <ul className="space-y-2">
            {(claims as Claim[]).map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-sand">
                <div>
                  <p className="font-semibold">{c.business_name}</p>
                  <p className="text-sm text-muted">
                    {t.claimStatus[c.status as keyof typeof t.claimStatus] ?? c.status} · {new Date(c.created_at).toLocaleDateString(lang === "de" ? "de-DE" : "es-ES")}
                  </p>
                  {c.email_verified_at && (
                    <p className="mt-1 flex items-center gap-1 text-sm text-forest"><CheckCircle2 className="h-4 w-4" aria-hidden="true" />{t.emailVerified}</p>
                  )}
                </div>
                {c.verification_method === "business_email" && !c.email_verified_at && c.status === "new" && (
                  <Link href={`/${lang}/propietarios/verificar/${c.id}`} className="text-sm font-semibold text-terracotta hover:underline">{t.enterCode}</Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
