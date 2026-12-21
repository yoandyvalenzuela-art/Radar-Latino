import Link from "next/link";
import { Logo } from "./Logo";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function Header({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const other: Locale = lang === "es" ? "de" : "es";
  return (
    <header className="border-b border-sand bg-cream/90 backdrop-blur sticky top-0 z-20">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 bg-white px-3 py-2 rounded">
        {dict.nav.skip}
      </a>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href={`/${lang}`} aria-label="RADAR LATINO">
          <Logo compact />
        </Link>
        <nav className="flex items-center gap-1 text-sm font-medium sm:gap-2">
          <Link href={`/${lang}/categorias`} className="hidden rounded-full px-3 py-2 hover:bg-sand sm:inline-block">
            {dict.nav.categories}
          </Link>
          <Link href={`/${lang}/propietarios`} className="hidden rounded-full px-3 py-2 hover:bg-sand md:inline-block">
            {dict.owner.navLink}
          </Link>
          <Link
            href={`/${lang}/anadir-negocio`}
            className="whitespace-nowrap rounded-full bg-terracotta px-3 py-2 text-white hover:bg-terracotta-dark sm:px-4"
          >
            {dict.nav.addBusiness}
          </Link>
          <Link
            href={`/${other}`}
            hrefLang={other}
            className="rounded-full border border-sand px-3 py-2 uppercase hover:bg-sand"
            aria-label={`${dict.nav.language}: ${other.toUpperCase()}`}
          >
            {other}
          </Link>
        </nav>
      </div>
    </header>
  );
}
