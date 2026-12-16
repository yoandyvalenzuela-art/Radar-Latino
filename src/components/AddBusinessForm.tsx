"use client";

import { submitBusiness } from "@/lib/actions";
import { Field, FormShell, type FormTexts } from "./forms";

type Texts = {
  businessName: string; city: string; category: string; chooseCategory: string; website: string; phone: string;
  description: string; yourName: string; yourEmail: string; isOwner: string; successTitle: string; successBody: string;
};

export function AddBusinessForm({
  lang, t, forms, categories,
}: { lang: string; t: Texts; forms: FormTexts; categories: { id: number; name: string }[] }) {
  return (
    <FormShell action={submitBusiness} texts={forms} lang={lang} success={{ title: t.successTitle, body: t.successBody }}>
      {(errors) => (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="business_name" label={t.businessName} required errors={errors} texts={forms} />
            <Field name="city" label={t.city} required errors={errors} texts={forms} autoComplete="address-level2" />
          </div>
          <div>
            <label htmlFor="category_id" className="text-sm font-semibold">
              {t.category} <span className="font-normal text-muted">({forms.optional})</span>
            </label>
            <select id="category_id" name="category_id" defaultValue="" className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2.5">
              <option value="">{t.chooseCategory}</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="website" label={t.website} errors={errors} texts={forms} placeholder="www.…" />
            <Field name="phone" label={t.phone} type="tel" errors={errors} texts={forms} />
          </div>
          <Field name="description" label={t.description} multiline errors={errors} texts={forms} />
          <hr className="border-sand" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="submitter_name" label={t.yourName} required errors={errors} texts={forms} autoComplete="name" />
            <Field name="submitter_email" label={t.yourEmail} type="email" required errors={errors} texts={forms} autoComplete="email" />
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="is_owner" className="h-4 w-4 accent-terracotta" />
            {t.isOwner}
          </label>
        </>
      )}
    </FormShell>
  );
}
