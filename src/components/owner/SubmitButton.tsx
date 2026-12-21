"use client";

import { useFormStatus } from "react-dom";

/** Botón que se desactiva mientras se envía el formulario (evita dobles envíos). */
export function SubmitButton({ label, pendingLabel, variant = "primary" }: { label: string; pendingLabel?: string; variant?: "primary" | "secondary" | "danger" | "link" }) {
  const { pending } = useFormStatus();
  const cls = {
    primary: "rounded-full bg-terracotta px-5 py-2.5 font-semibold text-white hover:bg-terracotta-dark",
    secondary: "rounded-full bg-forest px-4 py-2 text-sm font-semibold text-cream",
    danger: "rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50",
    link: "text-sm text-red-700 hover:underline",
  }[variant];
  return (
    <button type="submit" disabled={pending} className={`${cls} disabled:opacity-60`}>
      {pending ? pendingLabel ?? label : label}
    </button>
  );
}
