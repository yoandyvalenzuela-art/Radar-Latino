"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/owner-actions";

/**
 * Formulario que llama a una acción del servidor sin vaciar los campos si hay un error
 * (así quien escribe no pierde lo que había puesto). Los mensajes vienen del diccionario.
 */
export function ActionForm({
  action, messages, fieldLabels = {}, submit, pendingLabel, children, className, encType,
}: {
  action: (form: FormData) => Promise<ActionResult>;
  messages: Record<string, unknown>;
  fieldLabels?: Record<string, string>;
  submit: string;
  pendingLabel: string;
  children: ReactNode;
  className?: string;
  encType?: string;
}) {
  const [state, setState] = useState<ActionResult>({});
  const [pending, start] = useTransition();
  const invalid = (state.fields ?? []).map((f) => fieldLabels[f] ?? f);
  const text = (k?: string) => (k && typeof messages[k] === "string" ? (messages[k] as string) : undefined);
  return (
    <form
      noValidate={false}
      encType={encType}
      className={className ?? "space-y-5"}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => setState((await action(data)) ?? {}));
      }}
    >
      {(state.error || invalid.length > 0) && (
        <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {state.error && <p>{text(state.error) ?? text("saveError")}</p>}
          {invalid.length > 0 && <p>{text("fieldsInvalid")}: {invalid.join(", ")}</p>}
        </div>
      )}
      {state.ok && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-900">{text(state.ok)}</p>}
      {children}
      <button type="submit" disabled={pending} className="rounded-full bg-terracotta px-6 py-3 font-semibold text-white hover:bg-terracotta-dark disabled:opacity-60">
        {pending ? pendingLabel : submit}
      </button>
    </form>
  );
}
