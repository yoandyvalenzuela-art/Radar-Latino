"use client";

import { useActionState } from "react";
import { signIn, type AdminFormState } from "@/lib/admin-actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, { status: "idle" } as AdminFormState);
  return (
    <form action={action} className="mt-6 space-y-4 rounded-3xl bg-white p-6 ring-1 ring-sand">
      {state.message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{state.message}</p>}
      <label className="block text-sm font-semibold">Email
        <input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-xl border border-sand px-3 py-2.5" />
      </label>
      <label className="block text-sm font-semibold">Contraseña
        <input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-xl border border-sand px-3 py-2.5" />
      </label>
      <button disabled={pending} className="w-full rounded-full bg-terracotta px-5 py-3 font-semibold text-white disabled:opacity-60">
        {pending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
