import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { env } from "@/lib/env";

export const metadata: Metadata = { title: "Impressum" };

export default async function ImpressumPage({ params }: PageProps<"/[lang]/impressum">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const i = env.impressum;
  const complete = i.name && i.street && i.city && i.email;
  return (
    <div className="prose mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.legal.impressumTitle}</h1>
      {complete ? (
        <div className="mt-6 space-y-4">
          <p className="font-semibold">Angaben gemäß § 5 DDG</p>
          <address className="not-italic">
            {i.name}<br />{i.street}<br />{i.city}
          </address>
          <p>
            E-Mail: <a className="underline" href={`mailto:${i.email}`}>{i.email}</a>
            {i.phone && <><br />Telefon: {i.phone}</>}
          </p>
          <p>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV: {i.name}, {i.street}, {i.city}</p>
          <p className="text-sm text-muted">
            Die Europäische Kommission stellt eine Plattform zur Online-Streitbeilegung bereit. Wir sind nicht bereit
            und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.
          </p>
        </div>
      ) : (
        <p role="alert" className="mt-6 rounded-xl bg-sun/20 p-4">{dict.legal.impressumMissing}</p>
      )}
    </div>
  );
}
