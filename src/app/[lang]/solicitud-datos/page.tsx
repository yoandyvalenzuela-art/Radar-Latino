import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getBusiness } from "@/lib/data";
import { DataRequestForm } from "@/components/DataRequestForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/solicitud-datos">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).dataRequest.title, robots: { index: false } };
}

export default async function DataRequestPage({ params, searchParams }: PageProps<"/[lang]/solicitud-datos">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { negocio } = await searchParams;
  const dict = await getDictionary(lang);
  const b = typeof negocio === "string" && /^[a-z0-9-]{1,80}$/.test(negocio) ? await getBusiness(negocio, lang) : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.dataRequest.title}</h1>
      <p className="mb-8 mt-2 text-muted">{dict.dataRequest.intro}</p>
      <DataRequestForm lang={lang} t={dict.dataRequest} forms={dict.forms} business={b ? { slug: b.slug, name: b.name } : null} />
    </div>
  );
}
