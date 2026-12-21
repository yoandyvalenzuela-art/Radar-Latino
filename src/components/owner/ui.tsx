import Link from "next/link";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";

type Texts = Record<string, unknown>;
const msg = (t: Texts, key: unknown) => (typeof key === "string" && typeof t[key] === "string" ? (t[key] as string) : null);

/** Aviso de éxito o error a partir de ?ok= / ?error= (solo claves conocidas del diccionario). */
export function Notice({ t, ok, error }: { t: Texts; ok?: unknown; error?: unknown }) {
  const e = msg(t, error);
  const o = msg(t, ok);
  if (e) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{e}</p>;
  if (o) return <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-900">{o}</p>;
  return null;
}

/** Texto con un enlace marcado como <a>…</a> en el diccionario. */
export function LinkedText({ text, href }: { text: string; href: string }) {
  const [before, rest = ""] = text.split("<a>");
  const [linkText, after = ""] = rest.split("</a>");
  return (
    <span>
      {before}
      <Link href={href} className="underline" target="_blank">{linkText}</Link>
      {after}
    </span>
  );
}

export function Input({
  name, label, type = "text", defaultValue, required, hint, autoComplete, maxLength = 300, placeholder, disabled,
}: {
  name: string; label: string; type?: string; defaultValue?: string | null; required?: boolean; hint?: string;
  autoComplete?: string; maxLength?: number; placeholder?: string; disabled?: boolean;
}) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">{label}</label>
      <input
        id={name} name={name} type={type} defaultValue={defaultValue ?? undefined} required={required} autoComplete={autoComplete}
        maxLength={maxLength} placeholder={placeholder} disabled={disabled}
        aria-describedby={hint ? `${name}-hint` : undefined}
        className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2.5 outline-none focus:border-terracotta disabled:bg-sand/40"
      />
      {hint && <p id={`${name}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function TextArea({ name, label, defaultValue, maxLength, rows = 4, disabled }: { name: string; label: string; defaultValue?: string | null; maxLength: number; rows?: number; disabled?: boolean }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">{label}</label>
      <textarea
        id={name} name={name} rows={rows} maxLength={maxLength} defaultValue={defaultValue ?? undefined} disabled={disabled}
        className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2.5 outline-none focus:border-terracotta disabled:bg-sand/40"
      />
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand ${className}`}>{children}</section>;
}

/** Aviso de función no incluida en el plan, con enlace a los planes. */
export function Locked({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <p className="flex flex-wrap items-center gap-1 rounded-xl bg-sun/20 p-3 text-sm">
      <Lock className="h-4 w-4" aria-hidden="true" /> {text} · <Link href={href} className="font-semibold text-terracotta hover:underline">{cta}</Link>
    </p>
  );
}
