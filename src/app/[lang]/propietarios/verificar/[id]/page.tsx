import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { fill, getDictionary } from "@/i18n/dictionaries";
import { requireOwner } from "@/lib/supabase/session";
import { ownerResendCode, ownerVerifyCode } from "@/lib/owner-actions";
import { maskEmail } from "@/lib/owner-form";
import { SubmitButton } from "@/components/owner/SubmitButton";
import { Notice } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/verificar/[id]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.verifyTitle };
}

export default async function VerifyPage({ params, searchParams }: PageProps<"/[lang]/propietarios/verificar/[id]">) {
  const { lang, id } = await params;
  if (!hasLocale(lang) || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { ok, error } = await searchParams;
  const { supabase } = await requireOwner(lang);
  const t = (await getDictionary(lang)).owner;
  // Solo se ven las reclamaciones propias (regla por filas).
  const { data: claim } = await supabase.from("claims")
    .select("id, business_id, business_name, status, email_verified_at, verification_method").eq("id", id).maybeSingle();
  if (!claim || claim.verification_method !== "business_email") notFound();
  if (claim.email_verified_at) redirect(`/${lang}/propietarios?ok=codeOk`);
  const { data: b } = await supabase.from("businesses").select("email").eq("id", claim.business_id).maybeSingle();
  const email = b?.email ? maskEmail(b.email) : "";

  return (
    <div className="mx-auto max-w-md space-y-6">
      <Link href={`/${lang}/propietarios`} className="text-sm hover:underline">{t.back}</Link>
      <h1 className="text-3xl font-extrabold">{t.verifyTitle}</h1>
      <p className="font-semibold">{claim.business_name}</p>
      <p className="text-muted">{fill(t.verifyIntro, { email })}</p>
      <Notice t={t} ok={ok} error={error} />
      <form action={ownerVerifyCode} className="space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand">
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="claim_id" value={claim.id} />
        <label htmlFor="code" className="block text-sm font-semibold">{t.code}</label>
        <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required
          className="w-full rounded-xl border border-sand px-3 py-3 text-center text-2xl tracking-[0.4em] outline-none focus:border-terracotta" />
        <SubmitButton label={t.verify} pendingLabel={t.saving} />
      </form>
      <form action={ownerResendCode}>
        <input type="hidden" name="lang" value={lang} />
        <input type="hidden" name="claim_id" value={claim.id} />
        <button className="text-sm font-semibold text-terracotta hover:underline">{t.resend}</button>
      </form>
    </div>
  );
}
