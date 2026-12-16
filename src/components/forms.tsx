"use client";

import Link from "next/link";
import { useActionState, useState, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import type { FormState } from "@/lib/actions";

type Errors = Record<string, string>;
export type FormTexts = {
  required: string;
  optional: string;
  privacy: string;
  send: string;
  sending: string;
  errorSummary: string;
  serverError: string;
  errors: Record<string, string>;
};

export function Field({
  name, label, errors, texts, required, type = "text", multiline, placeholder, autoComplete, defaultValue,
}: {
  name: string; label: string; errors?: Errors; texts: FormTexts; required?: boolean; type?: string;
  multiline?: boolean; placeholder?: string; autoComplete?: string; defaultValue?: string;
}) {
  const err = errors?.[name];
  const cls = `mt-1 w-full rounded-xl border bg-white px-3 py-2.5 outline-none focus:border-terracotta ${err ? "border-red-600" : "border-sand"}`;
  const common = {
    id: name, name, required, placeholder, autoComplete, defaultValue,
    "aria-invalid": err ? true : undefined,
    "aria-describedby": err ? `${name}-error` : undefined,
    className: cls,
  };
  return (
    <div>
      <label htmlFor={name} className="text-sm font-semibold">
        {label} {!required && <span className="font-normal text-muted">({texts.optional})</span>}
      </label>
      {multiline ? <textarea rows={4} maxLength={2000} {...common} /> : <input type={type} maxLength={type === "email" ? 200 : 300} {...common} />}
      {err && <p id={`${name}-error` } className="mt-1 text-sm text-red-700">{texts.errors[err] ?? err}</p>}
    </div>
  );
}

export function FormShell({
  action, texts, lang, success, children,
}: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  texts: FormTexts;
  lang: string;
  success: { title: string; body: string };
  children: (errors: Errors | undefined) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, { status: "idle" } as FormState);
  const [startedAt] = useState(() => String(Date.now()));
  if (state.status === "success") {
    return (
      <div role="status" className="rounded-3xl bg-white p-8 ring-1 ring-sand">
        <CheckCircle2 className="h-10 w-10 text-forest" aria-hidden="true" />
        <p className="mt-4 text-xl font-bold">{success.title}</p>
        <p className="mt-2 text-muted">{success.body}</p>
      </div>
    );
  }
  const [before, rest = ""] = texts.privacy.split("<a>");
  const [linkText, after = ""] = rest.split("</a>");
  return (
    <form action={formAction} noValidate className="space-y-5 rounded-3xl bg-white p-6 ring-1 ring-sand sm:p-8">
      {state.status === "invalid" && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{texts.errorSummary}</p>}
      {state.status === "error" && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{texts.serverError}</p>}
      <input type="hidden" name="locale" value={lang} />
      <input type="hidden" name="started_at" value={startedAt} />
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label>Website <input name="company_website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      {children(state.errors)}
      <div>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="privacy" required className="mt-1 h-4 w-4 accent-terracotta" />
          <span>
            {before}
            <Link href={`/${lang}/privacidad`} className="underline" target="_blank">{linkText}</Link>
            {after}
          </span>
        </label>
        {state.errors?.privacy && <p className="mt-1 text-sm text-red-700">{texts.errors.required}</p>}
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-terracotta px-6 py-3 font-semibold text-white hover:bg-terracotta-dark disabled:opacity-60"
      >
        {pending ? texts.sending : texts.send}
      </button>
    </form>
  );
}
