import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireBusinessOwner } from "@/lib/supabase/session";
import { ownerLeaveBusiness, ownerRequestPlan } from "@/lib/owner-actions";
import { readLimits, type PlanLimits } from "@/lib/owner-form";
import { SubmitButton } from "@/components/owner/SubmitButton";
import { Card, Notice } from "@/components/owner/ui";

type Plan = { code: "free" | "pro" | "plus"; monthly_price_cents: number; limits: unknown };

export default async function OwnerPlanPage({ params, searchParams }: PageProps<"/[lang]/propietarios/negocio/[id]/plan">) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { ok, error } = await searchParams;
  const { supabase } = await requireBusinessOwner(lang, id);
  const t = (await getDictionary(lang)).owner;
  const [{ data: plans }, { data: b }, { data: pending }] = await Promise.all([
    supabase.from("plans").select("code, monthly_price_cents, limits").order("monthly_price_cents"),
    supabase.from("businesses").select("plan").eq("id", id).single(),
    supabase.from("plan_requests").select("plan").eq("business_id", id).in("status", ["new", "in_review"]),
  ]);
  const pendingPlans = new Set((pending ?? []).map((p) => p.plan));
  const price = (cents: number) => (cents / 100).toLocaleString(lang === "de" ? "de-DE" : "es-ES", { minimumFractionDigits: 2 });
  const features = (l: PlanLimits) => [
    t.base,
    l.max_photos > 0 && fill(t.features.max_photos, { n: l.max_photos }),
    l.max_offers > 0 && fill(t.features.max_offers, { n: l.max_offers }),
    l.extended_profile && t.features.extended_profile,
    l.social_links && t.features.social_links,
    l.stats && t.features.stats,
    l.contact_stats && t.features.contact_stats,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <p className="text-muted">{t.planIntro}</p>
      <Notice t={t} ok={ok} error={error} />
      <div className="grid gap-4 md:grid-cols-3">
        {((plans ?? []) as Plan[]).map((p) => {
          const current = b?.plan === p.code;
          return (
            <section key={p.code} className={`flex flex-col rounded-3xl bg-white p-6 ring-1 ${current ? "ring-2 ring-forest" : "ring-sand"}`}>
              <h2 className="text-xl font-extrabold">{t.planNames[p.code]}</h2>
              <p className="mt-1 text-2xl font-bold">{p.monthly_price_cents ? fill(t.perMonth, { price: price(p.monthly_price_cents) }) : t.free}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {features(readLimits(p.limits)).map((f) => (
                  <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />{f}</li>
                ))}
              </ul>
              <div className="mt-5">
                {current ? (
                  <p className="font-semibold text-forest">{t.currentPlan}</p>
                ) : pendingPlans.has(p.code) ? (
                  <p className="font-semibold text-muted">{t.pendingRequest}</p>
                ) : (
                  <form action={ownerRequestPlan}>
                    <input type="hidden" name="lang" value={lang} />
                    <input type="hidden" name="business_id" value={id} />
                    <input type="hidden" name="plan" value={p.code} />
                    <SubmitButton label={t.requestPlan} pendingLabel={t.saving} variant="secondary" />
                  </form>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <p className="text-xs text-muted">{t.noGuarantee}</p>
      <Card>
        <h2 className="font-bold">{t.leave}</h2>
        <p className="text-sm text-muted">{t.leaveHelp}</p>
        <form action={ownerLeaveBusiness}>
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="business_id" value={id} />
          <SubmitButton label={t.leave} variant="danger" />
        </form>
      </Card>
    </div>
  );
}
