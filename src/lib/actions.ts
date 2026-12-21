"use server";

import { publicClient } from "@/lib/supabase/server";
import { notifyAdmin } from "@/lib/notify";
import { looksLikeSpam, validateClaim, validateContact, validateDataRequest, validateSubmission, type FieldErrors } from "@/lib/validation";
import { sendEmail } from "@/lib/notify";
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

  const db = publicClient();
  const slug = String(form.get("business_slug") ?? "");
  const { data: b } = slug
    ? await db.from("businesses").select("id").eq("slug", slug).eq("status", "published").maybeSingle()
    : { data: null };
  const { error } = await db.from("claims").insert({ ...result.data, business_id: b?.id ?? null, locale: localeOf(form) });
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

export async function sendContact(_prev: FormState, form: FormData): Promise<FormState> {
  const result = validateContact(form);
  if (!result.ok) return { status: "invalid", errors: result.errors };
  if (looksLikeSpam(form)) return { status: "success" };
  const slug = String(form.get("business_slug") ?? "");
  const db = publicClient();
  const { data: b } = await db.from("businesses").select("id, name, email").eq("slug", slug).eq("status", "published").maybeSingle();
  if (!b?.email) return { status: "error" };

  const { error } = await db.rpc("send_contact", {
    p_business_id: b.id, p_name: result.data.name, p_email: result.data.email,
    p_phone: result.data.phone, p_message: result.data.message, p_kind: result.data.kind,
  });
  if (error) {
    console.error("[contacto] no se pudo guardar", error.message);
    return { status: "error" };
  }
  const subjects = { contact_form: "Nueva consulta", quote: "Solicitud de presupuesto", reservation: "Solicitud de reserva" };
  const sent = await sendEmail({
    to: b.email,
    replyTo: result.data.email,
    subject: `${subjects[result.data.kind]} desde Radar Latino · Neue Anfrage über Radar Latino`,
    text: [
      `${result.data.name} te ha escrito a través de tu ficha en Radar Latino.`,
      "",
      result.data.message,
      "",
      `Email: ${result.data.email}`,
      result.data.phone ? `Teléfono: ${result.data.phone}` : "",
      "",
      "Responde directamente a este email. Radar Latino no cobra comisiones.",
    ].filter((l) => l !== null).join("\n"),
  });
  // En producción, si el email no sale, el visitante debe saberlo para usar otro canal.
  if (!sent && process.env.NODE_ENV === "production" && process.env.RADAR_LATINO_EMAIL_REQUIRED !== "false") return { status: "error" };
  return { status: "success" };
}

export async function submitDataRequest(_prev: FormState, form: FormData): Promise<FormState> {
  const result = validateDataRequest(form);
  if (!result.ok) return { status: "invalid", errors: result.errors };
  if (looksLikeSpam(form)) return { status: "success" };
  const slug = String(form.get("business_slug") ?? "");
  const db = publicClient();
  const { data: b } = slug
    ? await db.from("businesses").select("id, name").eq("slug", slug).eq("status", "published").maybeSingle()
    : { data: null };
  const businessText = String(form.get("business_name") ?? "").trim().slice(0, 120);
  const { error } = await db.from("data_requests").insert({
    ...result.data,
    business_id: b?.id ?? null,
    details: [b ? null : businessText && `Negocio: ${businessText}`, result.data.details].filter(Boolean).join("\n") || null,
  });
  if (error) {
    console.error("[solicitud RGPD] no se pudo guardar", error.message);
    return { status: "error" };
  }
  await notifyAdmin(`Solicitud RGPD (${result.data.kind}): ${b?.name ?? businessText}`, [
    `Tipo: ${result.data.kind}`,
    `Negocio: ${b?.name ?? businessText}`,
    `Solicitante: ${result.data.requester_name} <${result.data.requester_email}>`,
    "Plazo legal: 30 días. Revísala en el panel de administración.",
  ]);
  return { status: "success" };
}
