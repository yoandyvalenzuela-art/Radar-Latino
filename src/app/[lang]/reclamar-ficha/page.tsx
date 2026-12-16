import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { ClaimForm } from "@/components/ClaimForm";
import { getBusiness } from "@/lib/data";

export async function generateMetadata({ params }: PageProps<"/[lang]/reclamar-ficha">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).claim.title };
}

export default async function ClaimPage({ params, searchParams }: PageProps<"/[lang]/reclamar-ficha">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const { negocio } = await searchParams;
  const dict = await getDictionary(lang);
  const b = typeof negocio === "string" && /^[a-z0-9-]{1,80}$/.test(negocio) ? await getBusiness(negocio, lang) : null;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.claim.title}</h1>
      <p className="mt-2 mb-8 text-muted">{dict.claim.intro}</p>
      <ClaimForm lang={lang} t={dict.claim} forms={dict.forms} business={b ? { slug: b.slug, name: b.name, city: b.city } : null} />
    </div>
  );
}
