import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { requireOwner } from "@/lib/supabase/session";
import { ownerDeleteAccount, ownerUpdatePassword } from "@/lib/owner-actions";
import { ActionForm } from "@/components/owner/ActionForm";
import { Card, Input } from "@/components/owner/ui";

export async function generateMetadata({ params }: PageProps<"/[lang]/propietarios/cuenta">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owner.accountTitle };
}

export default async function AccountPage({ params }: PageProps<"/[lang]/propietarios/cuenta">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { user } = await requireOwner(lang);
  const t = (await getDictionary(lang)).owner;
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href={`/${lang}/propietarios`} className="text-sm hover:underline">{t.back}</Link>
      <h1 className="text-3xl font-extrabold">{t.accountTitle}</h1>
      <p className="text-muted">{user.email}</p>
      <Card>
        <h2 className="text-lg font-bold">{t.changePassword}</h2>
        <ActionForm action={ownerUpdatePassword} messages={t} fieldLabels={{ password: `${t.newPassword} (${t.passwordHint})` }} submit={t.save} pendingLabel={t.saving}>
          <input type="hidden" name="lang" value={lang} />
          <Input name="password" label={t.newPassword} type="password" required autoComplete="new-password" maxLength={200} hint={t.passwordHint} />
        </ActionForm>
      </Card>
      <Card className="ring-red-200">
        <h2 className="text-lg font-bold text-red-800">{t.deleteTitle}</h2>
        <p className="text-sm">{t.deleteHelp}</p>
        <ActionForm action={ownerDeleteAccount} messages={t} submit={t.deleteButton} pendingLabel={t.saving}>
          <input type="hidden" name="lang" value={lang} />
          <Input name="confirm" label={t.deleteConfirm} required autoComplete="off" maxLength={20} />
        </ActionForm>
      </Card>
    </div>
  );
}
