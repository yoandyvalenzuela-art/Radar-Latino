import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { currentUser } from "@/lib/supabase/session";
import { ownerSignIn } from "@/lib/owner-actions";
import { safeNext } from "@/lib/owner-form";
import { ActionForm } from "@/components/owner/ActionForm";
import { Input, Notice } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/acceso">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.loginTitle };
}

export default async function OwnerLoginPage({ params, searchParams }: PageProps<"/[lang]/propietarios/acceso">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { ok, error, next } = await searchParams;
  const { user } = await currentUser();
  if (user) redirect(safeNext(typeof next === "string" ? next : null, `/${lang}/propietarios`));
  const t = (await getDictionary(lang)).owner;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-3xl font-extrabold">{t.loginTitle}</h1>
      <p className="text-muted">{t.loginIntro}</p>
      <Notice t={t} ok={ok} error={error} />
      <div className="rounded-3xl bg-white p-6 ring-1 ring-sand">
        <ActionForm action={ownerSignIn} messages={t} submit={t.login} pendingLabel={t.loggingIn}>
          <input type="hidden" name="lang" value={lang} />
          <input type="hidden" name="next" value={typeof next === "string" ? next : ""} />
          <Input name="email" label={t.email} type="email" required autoComplete="email" maxLength={200} />
          <Input name="password" label={t.password} type="password" required autoComplete="current-password" maxLength={200} />
        </ActionForm>
        <p className="mt-4 text-sm"><Link href={`/${lang}/propietarios/recuperar`} className="text-terracotta hover:underline">{t.forgot}</Link></p>
      </div>
      <p className="text-center">
        {t.noAccount}{" "}
        <Link href={`/${lang}/propietarios/registro`} className="font-semibold text-terracotta hover:underline">{t.createAccount}</Link>
      </p>
    </div>
  );
}
