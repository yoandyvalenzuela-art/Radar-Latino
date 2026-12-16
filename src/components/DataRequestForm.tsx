"use client";

import { submitDataRequest } from "@/lib/actions";
import { Field, FormShell, type FormTexts } from "./forms";

type T = {
  business: string; kind: string; rectification: string; erasure: string; objection: string; access: string;
  yourName: string; yourEmail: string; details: string; successTitle: string; successBody: string;
};

export function DataRequestForm({ lang, t, forms, business }: { lang: string; t: T; forms: FormTexts; business: { slug: string; name: string } | null }) {
  return (
    <FormShell action={submitDataRequest} texts={forms} lang={lang} success={{ title: t.successTitle, body: t.successBody }}>
      {(errors) => (
        <>
          {business ? (
            <>
              <input type="hidden" name="business_slug" value={business.slug} />
              <p className="text-sm"><span className="font-semibold">{t.business}:</span> {business.name}</p>
            </>
          ) : (
            <Field name="business_name" label={t.business} errors={errors} texts={forms} />
          )}
          <fieldset>
            <legend className="text-sm font-semibold">{t.kind}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {(["rectification", "erasure", "objection", "access"] as const).map((k) => (
                <label key={k} className="flex items-center gap-2 rounded-xl border border-sand px-3 py-2 text-sm">
                  <input type="radio" name="kind" value={k} defaultChecked={k === "rectification"} className="accent-terracotta" />
                  {t[k]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="requester_name" label={t.yourName} required errors={errors} texts={forms} autoComplete="name" />
            <Field name="requester_email" label={t.yourEmail} type="email" required errors={errors} texts={forms} autoComplete="email" />
          </div>
          <Field name="details" label={t.details} multiline errors={errors} texts={forms} />
        </>
      )}
    </FormShell>
  );
}
