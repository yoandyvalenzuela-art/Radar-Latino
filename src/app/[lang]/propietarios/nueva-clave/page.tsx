import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireOwner } from "@/lib/supabase/session";
import { ownerUpdatePassword } from "@/lib/owner-actions";
import { ActionForm } from "@/components/owner/ActionForm";
import { Input } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/nueva-clave">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.newPasswordTitle };
}

export default async function NewPasswordPage({ params }: PageProps<"/[lang]/propietarios/nueva-clave">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  await requireOwner(lang);
  const t = (await getDictionary(lang)).owner;
  return (
    <div className="mx-auto max-w-md space-y-6">
      <h1 className="text-3xl font-extrabold">{t.newPasswordTitle}</h1>
      <div className="rounded-3xl bg-white p-6 ring-1 ring-sand">
        <ActionForm action={ownerUpdatePassword} messages={t} fieldLabels={{ password: `${t.newPassword} (${t.passwordHint})` }} submit={t.save} pendingLabel={t.saving}>
          <input type="hidden" name="lang" value={lang} />
          <Input name="password" label={t.newPassword} type="password" required autoComplete="new-password" maxLength={200} hint={t.passwordHint} />
        </ActionForm>
      </div>
    </div>
  );
}
