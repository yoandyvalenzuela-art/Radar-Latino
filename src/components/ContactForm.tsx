"use client";

import { sendContact } from "@/lib/actions";
import { Field, FormShell, type FormTexts } from "./forms";

type T = {
  kind: string; kindContact: string; kindQuote: string; kindReservation: string; yourName: string; yourEmail: string;
  yourPhone: string; message: string; contactPrivacy: string; sent: string; sentBody: string;
};

export function ContactForm({ lang, slug, t, forms }: { lang: string; slug: string; t: T; forms: FormTexts }) {
  return (
    <FormShell action={sendContact} texts={{ ...forms, privacy: t.contactPrivacy }} lang={lang} success={{ title: t.sent, body: t.sentBody }}>
      {(errors) => (
        <>
          <input type="hidden" name="business_slug" value={slug} />
          <div>
            <label htmlFor="kind" className="text-sm font-semibold">{t.kind}</label>
            <select id="kind" name="kind" defaultValue="contact_form" className="mt-1 w-full rounded-xl border border-sand bg-white px-3 py-2.5">
              <option value="contact_form">{t.kindContact}</option>
              <option value="quote">{t.kindQuote}</option>
              <option value="reservation">{t.kindReservation}</option>
            </select>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field name="name" label={t.yourName} required errors={errors} texts={forms} autoComplete="name" />
            <Field name="email" label={t.yourEmail} type="email" required errors={errors} texts={forms} autoComplete="email" />
          </div>
          <Field name="phone" label={t.yourPhone} type="tel" errors={errors} texts={forms} autoComplete="tel" />
          <Field name="message" label={t.message} multiline required errors={errors} texts={forms} />
        </>
      )}
    </FormShell>
  );
}
