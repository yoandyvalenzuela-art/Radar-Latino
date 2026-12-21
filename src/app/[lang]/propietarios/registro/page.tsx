import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { currentUser } from "@/lib/supabase/session";
import { ownerSignUp } from "@/lib/owner-actions";
import { ActionForm } from "@/components/owner/ActionForm";
import { Input, LinkedText } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/registro">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.registerTitle };
}

export default async function OwnerRegisterPage({ params }: PageProps<"/[lang]/propietarios/registro">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { user } = await currentUser();
  if (user) redirect(`/${lang}/propietarios`);
  const t = (await getDictionary(lang)).owner;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-3xl font-extrabold">{t.registerTitle}</h1>
      <p className="text-muted">{t.registerIntro}</p>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-sand">
        <ActionForm
          action={ownerSignUp}
          messages={t}
          fieldLabels={{ name: t.name, email: t.email, password: `${t.password} (${t.passwordHint})`, privacy: t.registerPrivacy.replace(/<\/?a>/g, "") }}
          submit={t.register}
          pendingLabel={t.registering}
        >
          <input type="hidden" name="lang" value={lang} />
          <Input name="name" label={t.name} required autoComplete="name" maxLength={120} />
          <Input name="email" label={t.email} type="email" required autoComplete="email" maxLength={200} />
          <Input name="password" label={t.password} type="password" required autoComplete="new-password" maxLength={200} hint={t.passwordHint} />
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" name="privacy" required className="mt-1 h-4 w-4 accent-terracotta" />
            <LinkedText text={t.registerPrivacy} href={`/${lang}/privacidad`} />
          </label>
        </ActionForm>
      </div>
      <p className="text-center">
        {t.haveAccount}{" "}
        <Link href={`/${lang}/propietarios/acceso`} className="font-semibold text-terracotta hover:underline">{t.login}</Link>
      </p>
    </div>
  );
}
