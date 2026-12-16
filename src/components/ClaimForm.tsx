"use client";

import { submitClaim } from "@/lib/actions";
import { Field, FormShell, type FormTexts } from "./forms";

type Texts = {
  businessName: string; city: string; yourName: string; yourEmail: string; yourPhone: string; role: string;
  rolePlaceholder: string; message: string; successTitle: string; successBody: string;
};

export function ClaimForm({ lang, t, forms }: { lang: string; t: Texts; forms: FormTexts }) {
  return (
    <FormShell action={submitClaim} texts={forms} lang={lang} success={{ title: t.successTitle, body: t.successBody }}>
      {(errors) => (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="business_name" label={t.businessName} required errors={errors} texts={forms} />
            <Field name="city" label={t.city} required errors={errors} texts={forms} />
            <Field name="claimant_name" label={t.yourName} required errors={errors} texts={forms} autoComplete="name" />
            <Field name="claimant_email" label={t.yourEmail} type="email" required errors={errors} texts={forms} autoComplete="email" />
            <Field name="claimant_phone" label={t.yourPhone} type="tel" errors={errors} texts={forms} autoComplete="tel" />
            <Field name="role_in_business" label={t.role} placeholder={t.rolePlaceholder} errors={errors} texts={forms} />
          </div>
          <Field name="message" label={t.message} multiline errors={errors} texts={forms} />
        </>
      )}
    </FormShell>
  );
}
