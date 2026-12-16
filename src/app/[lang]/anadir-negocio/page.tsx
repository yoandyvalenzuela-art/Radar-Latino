import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCategories } from "@/lib/data";
import { AddBusinessForm } from "@/components/AddBusinessForm";

export async function generateMetadata({ params }: PageProps<"/[lang]/anadir-negocio">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).add.title };
}

export default async function AddBusinessPage({ params }: PageProps<"/[lang]/anadir-negocio">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, categories] = await Promise.all([getDictionary(lang), getCategories(lang)]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.add.title}</h1>
      <p className="mt-2 mb-8 text-muted">{dict.add.intro}</p>
      <AddBusinessForm lang={lang} t={dict.add} forms={dict.forms} categories={categories.map(({ id, name }) => ({ id, name }))} />
    </div>
  );
}
