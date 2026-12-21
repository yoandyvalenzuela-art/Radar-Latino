import type { Metadata } from "next";

// El área de propietarios es privada: que no la indexen los buscadores.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function OwnerLayout({ children }: LayoutProps<"/[lang]/propietarios">) {
  return <div className="mx-auto max-w-4xl px-4 py-10">{children}</div>;
}
