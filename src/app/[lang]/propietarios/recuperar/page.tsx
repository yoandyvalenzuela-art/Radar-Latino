import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { ownerResetPassword } from "@/lib/owner-actions";
import { ActionForm } from "@/components/owner/ActionForm";
import { Input } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/recuperar">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.resetTitle };
}

export default async function ResetPage({ params }: PageProps<"/[lang]/propietarios/recuperar">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const t = (await getDictionary(lang)).owner;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-3xl font-extrabold">{t.resetTitle}</h1>
      <p className="text-muted">{t.resetIntro}</p>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-sand">
        <ActionForm action={ownerResetPassword} messages={t} fieldLabels={{ email: t.email }} submit={t.resetSend} pendingLabel={t.saving}>
          <input type="hidden" name="lang" value={lang} />
          <Input name="email" label={t.email} type="email" required autoComplete="email" maxLength={200} />
        </ActionForm>
      </div>
    </div>
  );
}
