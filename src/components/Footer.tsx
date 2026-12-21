import Link from "next/link";
import { Logo } from "./Logo";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Locale } from "@/i18n/config";

export function Footer({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  return (
    <footer className="mt-20 border-t border-sand bg-sand/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-sm text-muted">{dict.footer.tagline}</p>
          <p className="text-sm font-medium text-forest">{dict.footer.rights}</p>
        </div>
        <nav className="flex flex-col gap-2 text-sm">
          <Link href={`/${lang}/categorias`} className="hover:underline">{dict.nav.categories}</Link>
          <Link href={`/${lang}/anadir-negocio`} className="hover:underline">{dict.nav.addBusiness}</Link>
          <Link href={`/${lang}/reclamar-ficha`} className="hover:underline">{dict.nav.claim}</Link>
          <Link href={`/${lang}/propietarios`} className="hover:underline">{dict.owner.navLink}</Link>
          <Link href={`/${lang}/impressum`} className="hover:underline">{dict.footer.impressum}</Link>
          <Link href={`/${lang}/privacidad`} className="hover:underline">{dict.footer.privacy}</Link>
        </nav>
      </div>
    </footer>
  );
}
