"use server";

import { publicClient } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/notify";
import { looksLikeSpam, validateClaim, validateSubmission, type FieldErrors } from "@/lib/validation";
import { hasLocale } from "@/i18n/config";

export type FormState = { status: "idle" | "success" | "invalid" | "error"; errors?: FieldErrors };

function localeOf(form: FormData) {
  const l = String(form.get("locale") ?? "es");
  return hasLocale(l) ? l : "es";
}

export async function submitBusiness(_prev: FormState, form: FormData): Promise<FormState> {
  const result = validateSubmission(form);
  if (!result.ok) return { status: "invalid", errors: result.errors };
  // A un robot le decimos que todo fue bien, pero no guardamos nada.
  if (looksLikeSpam(form)) return { status: "success" };

  const { error } = await publicClient()
    .from("business_submissions")
    .insert({ ...result.data, locale: localeOf(form) });
  if (error) {
    console.error("[alta de negocio] no se pudo guardar", error.message);
    return { status: "error" };
  }
  await notifyAdmin(`Nuevo negocio propuesto: ${result.data.business_name}`, [
    `Negocio: ${result.data.business_name}`,
    `Ciudad: ${result.data.city}`,
    `Web: ${result.data.website ?? "-"}`,
    `Propuesto por: ${result.data.submitter_name}${result.data.is_owner ? " (propietario)" : ""}`,
    "Revísalo en la tabla business_submissions de Supabase.",
  ]);
  return { status: "success" };
}

export async function submitClaim(_prev: FormState, form: FormData): Promise<FormState> {
  const result = validateClaim(form);
  if (!result.ok) return { status: "invalid", errors: result.errors };
  if (looksLikeSpam(form)) return { status: "success" };

  const { error } = await publicClient()
    .from("claims")
    .insert({ ...result.data, locale: localeOf(form) });
  if (error) {
    console.error("[reclamación] no se pudo guardar", error.message);
    return { status: "error" };
  }
  await notifyAdmin(`Reclamación de ficha: ${result.data.business_name}`, [
    `Negocio: ${result.data.business_name} (${result.data.city})`,
    `Solicitante: ${result.data.claimant_name}, ${result.data.role_in_business ?? "función no indicada"}`,
    "Verifica la identidad antes de dar acceso. Detalles en la tabla claims de Supabase.",
  ]);
  return { status: "success" };
}
