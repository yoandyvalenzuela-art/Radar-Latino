import type { Metadata } from "next";
import Link from "next/link";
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
      <section className="mt-6 rounded-3xl bg-forest p-6 text-cream">
        <h2 className="text-xl font-bold">{dict.owner.ownerCtaTitle}</h2>
        <p className="mt-2 text-cream/90">{dict.owner.ownerCtaBody}</p>
        <Link
          href={`/${lang}/propietarios/reclamar${b ? `?negocio=${b.slug}` : ""}`}
          className="mt-4 inline-block rounded-full bg-sun px-5 py-3 font-semibold text-ink hover:brightness-95"
        >
          {dict.owner.ownerCtaButton}
        </Link>
      </section>
      <p className="mt-10 mb-2 font-semibold">{dict.owner.noAccountForm}</p>
      <p className="mb-8 text-muted">{dict.claim.intro}</p>
      <ClaimForm lang={lang} t={dict.claim} forms={dict.forms} business={b ? { slug: b.slug, name: b.name, city: b.city } : null} />
    </div>
  );
}
