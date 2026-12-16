import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getCategories } from "@/lib/data";
import { CategoryIcon } from "@/components/CategoryIcon";

export async function generateMetadata({ params }: PageProps<"/[lang]/categorias">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).categories.title };
}

export default async function CategoriesPage({ params }: PageProps<"/[lang]/categorias">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, categories] = await Promise.all([getDictionary(lang), getCategories(lang)]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.categories.title}</h1>
      <p className="mt-2 text-muted">{dict.categories.intro}</p>
      <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((c) => (
          <li key={c.slug}>
            <Link
              href={`/${lang}/buscar?categoria=${c.slug}`}
              className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 font-medium ring-1 ring-sand hover:ring-terracotta"
            >
              <span className="shrink-0 rounded-xl bg-cream p-2 text-terracotta"><CategoryIcon name={c.icon} /></span>
              <span className="min-w-0 hyphens-auto break-words">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
