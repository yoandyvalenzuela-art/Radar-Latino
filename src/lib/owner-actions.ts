"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { env } from "@/lib/env";
import { hasLocale } from "@/i18n/config";
import { requireBusinessOwner, requireOwner, sessionClient } from "@/lib/supabase/session";
import { serviceClient } from "@/lib/supabase/service";
import { notifyAdmin, sendEmail } from "@/lib/notify";
import { claimCodeEmail } from "@/lib/owner-emails";
import { parseOwnerForm, safeNext } from "@/lib/owner-form";

/** Resultado de un formulario enviado con ActionForm: claves de mensaje del diccionario. */
export type ActionResult = { error?: string; ok?: string; fields?: string[] };

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};
const langOf = (f: FormData) => {
  const l = str(f, "lang");
  return hasLocale(l) ? l : "es";
};
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const callback = (next: string) => `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(next)}`;

// Cuenta ---------------------------------------------------------------------------------

export async function ownerSignUp(form: FormData): Promise<ActionResult> {
  const lang = langOf(form);
  const name = str(form, "name");
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const fields: string[] = [];
  if (name.length < 2 || name.length > 120) fields.push("name");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fields.push("email");
  if (password.length < 10 || password.length > 200) fields.push("password");
  if (form.get("privacy") !== "on") fields.push("privacy");
  if (fields.length) return { fields };

  const supabase = await sessionClient();
  const { data, error } = await supabase.auth.signUp({
    email, password, options: { data: { full_name: name }, emailRedirectTo: callback(`/${lang}/propietarios`) },
  });
  if (error || !data.user) return { error: "registerError" };
  // Si el email ya existía, Supabase devuelve un usuario sin identidades y no envía nada.
  if (!data.session) return { ok: "checkEmail" };
  redirect(`/${lang}/propietarios`);
}

export async function ownerSignIn(form: FormData): Promise<ActionResult> {
  const lang = langOf(form);
  const supabase = await sessionClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(form, "email").toLowerCase(),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "loginError" };
  redirect(safeNext(str(form, "next"), `/${lang}/propietarios`));
}

export async function ownerSignOut(form: FormData) {
  const lang = langOf(form);
  const supabase = await sessionClient();
  await supabase.auth.signOut();
  redirect(`/${lang}/propietarios/acceso`);
}

export async function ownerResetPassword(form: FormData): Promise<ActionResult> {
  const lang = langOf(form);
  const email = str(form, "email").toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { fields: ["email"] };
  const supabase = await sessionClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback(`/${lang}/propietarios/nueva-clave`) });
  if (error) console.error("[propietarios] recuperar contraseña", error.message);
  // Siempre la misma respuesta: no revelamos si el email tiene cuenta.
  return { ok: "resetSent" };
}

export async function ownerUpdatePassword(form: FormData): Promise<ActionResult> {
  const lang = langOf(form);
  const { supabase } = await requireOwner(lang);
  const password = String(form.get("password") ?? "");
  if (password.length < 10 || password.length > 200) return { fields: ["password"] };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "saveError" };
  redirect(`/${lang}/propietarios?ok=passwordSaved`);
}

export async function ownerDeleteAccount(form: FormData): Promise<ActionResult> {
  const lang = langOf(form);
  const { supabase, user } = await requireOwner(lang);
  const word = str(form, "confirm").toUpperCase();
  if (word !== "BORRAR" && word !== "LÖSCHEN" && word !== "LOESCHEN") return { error: "deleteWrong" };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin) return { error: "saveError" }; // un administrador no se borra desde aquí
  const db = serviceClient();
  // Las reclamaciones guardan nombre, email y teléfono de la persona: se borran con la cuenta.
  await db.from("claims").delete().eq("user_id", user.id);
  const { error } = await db.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[propietarios] borrar cuenta", error.message);
    return { error: "saveError" };
  }
  await supabase.auth.signOut();
  await notifyAdmin("Un propietario ha borrado su cuenta", [`Usuario: ${user.id}`, "Sus accesos a fichas se han eliminado."]);
  redirect(`/${lang}/propietarios/acceso?ok=deleted`);
}

// Reclamar una ficha -------------------------------------------------------------------------

async function issueCode(claimId: string, userId: string): Promise<"codeSent" | "codeWait" | "codeFailed"> {
  const db = serviceClient();
  const { data, error } = await db.rpc("claim_issue_code", { p_claim: claimId, p_user: userId });
  if (error || !data?.[0]) {
    if (error && /espera|demasiados/.test(error.message)) return "codeWait";
    console.error("[reclamación] código", error?.message);
    return "codeFailed";
  }
  const { code, business_email, business_name, locale } = data[0] as { code: string; business_email: string; business_name: string; locale: string };
  const mail = claimCodeEmail(locale, business_name, code);
  const sent = await sendEmail({ to: business_email, subject: mail.subject, text: mail.text });
  // En desarrollo, sin Resend, el código se ve en el log del servidor para poder probar.
  if (!sent && process.env.NODE_ENV !== "production") console.info(`[reclamación] código de prueba para ${claimId}: ${code}`);
  return sent || process.env.NODE_ENV !== "production" ? "codeSent" : "codeFailed";
}

export async function ownerClaim(form: FormData) {
  const lang = langOf(form);
  const { supabase, user } = await requireOwner(lang);
  const businessId = str(form, "business_id");
  const slug = str(form, "slug");
  const back = `/${lang}/propietarios/reclamar?negocio=${encodeURIComponent(slug)}`;
  const method = str(form, "method");
  if (!isUuid(businessId) || !["business_email", "phone_call", "other"].includes(method)) redirect(`${back}&error=claimError`);
  if (form.get("privacy") !== "on") redirect(`${back}&error=privacyRequired`);
  const message = str(form, "message");
  if (method === "other" && message.length < 10) redirect(`${back}&error=messageRequired`);

  const { data: claimId, error } = await supabase.rpc("owner_claim", {
    p_business: businessId, p_method: method, p_role: str(form, "role").slice(0, 80), p_phone: str(form, "phone").slice(0, 40),
    p_message: message.slice(0, 2000), p_locale: lang, p_name: null,
  });
  if (error) {
    const key = /ya gestionas/.test(error.message) ? "alreadyOwner" : /demasiadas/.test(error.message) ? "tooManyClaims" : "claimError";
    redirect(`${back}&error=${key}`);
  }
  const { data: b } = await supabase.from("businesses").select("name").eq("id", businessId).maybeSingle();
  await notifyAdmin(`Reclamación de ficha con cuenta: ${b?.name ?? businessId}`, [
    `Negocio: ${b?.name ?? businessId}`,
    `Cuenta: ${user.email}`,
    `Verificación elegida: ${method}`,
    "Revísala en /admin (Reclamaciones de ficha).",
  ]);
  if (method === "business_email") {
    const r = await issueCode(claimId as string, user.id);
    redirect(`/${lang}/propietarios/verificar/${claimId}?${r === "codeSent" ? "ok" : "error"}=${r}`);
  }
  revalidatePath(`/${lang}/propietarios`);
  redirect(`/${lang}/propietarios?ok=claimSent`);
}

export async function ownerResendCode(form: FormData) {
  const lang = langOf(form);
  const { user } = await requireOwner(lang);
  const claimId = str(form, "claim_id");
  if (!isUuid(claimId)) redirect(`/${lang}/propietarios`);
  const r = await issueCode(claimId, user.id);
  redirect(`/${lang}/propietarios/verificar/${claimId}?${r === "codeSent" ? "ok" : "error"}=${r}`);
}

export async function ownerVerifyCode(form: FormData) {
  const lang = langOf(form);
  const { supabase } = await requireOwner(lang);
  const claimId = str(form, "claim_id");
  if (!isUuid(claimId)) redirect(`/${lang}/propietarios`);
  const { data: ok } = await supabase.rpc("owner_verify_claim_code", { p_claim: claimId, p_code: str(form, "code").replace(/\D/g, "") });
  if (!ok) redirect(`/${lang}/propietarios/verificar/${claimId}?error=codeWrong`);
  await notifyAdmin("Reclamación con email del negocio verificado", ["Un propietario ha confirmado el código enviado al email de su ficha.", "Revísala en /admin."]);
  revalidatePath(`/${lang}/propietarios`);
  redirect(`/${lang}/propietarios?ok=codeOk`);
}

// Gestionar la ficha -------------------------------------------------------------------------

const panel = (lang: string, id: string, tab = "") => `/${lang}/propietarios/negocio/${id}${tab ? `/${tab}` : ""}`;

export async function ownerSaveBusiness(form: FormData): Promise<ActionResult> {
  const lang = langOf(form);
  const parsed = parseOwnerForm(form);
  if (!parsed.ok) return { error: "saveError", fields: Object.keys(parsed.errors) };
  const { supabase, user } = await requireBusinessOwner(lang, parsed.data.id);
  const { error } = await supabase.rpc("owner_save_business", { p: parsed.data });
  if (error) {
    console.error("[propietario] guardar", error.message);
    return { error: "saveError" };
  }
  const { data: b } = await supabase.from("businesses").select("name, slug").eq("id", parsed.data.id).single();
  await notifyAdmin(`Ficha actualizada por su propietario: ${b?.name}`, [
    `Negocio: ${b?.name} (${env.siteUrl}/es/negocio/${b?.slug})`,
    `Cuenta: ${user.email}`,
    "Los cambios ya están publicados. El historial queda en audit_log.",
  ]);
  revalidatePath("/", "layout");
  return { ok: "saved" };
}

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function ownerUploadPhoto(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase } = await requireBusinessOwner(lang, businessId);
  const back = panel(lang, businessId, "fotos");
  const file = form.get("photo");
  if (!(file instanceof File) || !PHOTO_TYPES[file.type] || file.size > MAX_PHOTO_BYTES || file.size === 0) redirect(`${back}?error=photoInvalid`);
  if (form.get("rights") !== "on") redirect(`${back}?error=photoRights`);
  const path = `${businessId}/${crypto.randomUUID()}.${PHOTO_TYPES[file.type]}`;
  const up = await supabase.storage.from("business-photos").upload(path, file, { contentType: file.type });
  if (up.error) redirect(`${back}?error=${/row-level security|policy/i.test(up.error.message) ? "photoLimit" : "photoError"}`);
  const { error } = await supabase.rpc("owner_add_photo", {
    p_business: businessId, p_path: path, p_alt_es: str(form, "alt_es").slice(0, 200), p_alt_de: str(form, "alt_de").slice(0, 200),
  });
  if (error) {
    await supabase.storage.from("business-photos").remove([path]);
    redirect(`${back}?error=${/límite/.test(error.message) ? "photoLimit" : "photoError"}`);
  }
  revalidatePath("/", "layout");
  redirect(`${back}?ok=photoOk`);
}

export async function ownerDeletePhoto(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase } = await requireBusinessOwner(lang, businessId);
  const { data: path } = await supabase.rpc("owner_delete_photo", { p_photo: str(form, "photo_id") });
  if (typeof path === "string") await supabase.storage.from("business-photos").remove([path]);
  revalidatePath("/", "layout");
  redirect(panel(lang, businessId, "fotos"));
}

export async function ownerCoverPhoto(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase } = await requireBusinessOwner(lang, businessId);
  await supabase.rpc("owner_cover_photo", { p_photo: str(form, "photo_id") });
  revalidatePath("/", "layout");
  redirect(panel(lang, businessId, "fotos"));
}

export async function ownerAddOffer(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase } = await requireBusinessOwner(lang, businessId);
  const back = panel(lang, businessId, "promociones");
  const date = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(str(form, k)) ? str(form, k) : null);
  const { error } = await supabase.rpc("owner_add_offer", {
    p_business: businessId,
    p: {
      title_es: str(form, "title_es"), title_de: str(form, "title_de"),
      description_es: str(form, "description_es"), description_de: str(form, "description_de"),
      valid_from: date("valid_from"), valid_until: date("valid_until"),
    },
  });
  if (error) redirect(`${back}?error=${/límite/.test(error.message) ? "offerLimit" : "offerInvalid"}`);
  revalidatePath("/", "layout");
  redirect(`${back}?ok=offerOk`);
}

export async function ownerDeleteOffer(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase } = await requireBusinessOwner(lang, businessId);
  await supabase.rpc("owner_delete_offer", { p_offer: str(form, "offer_id") });
  revalidatePath("/", "layout");
  redirect(panel(lang, businessId, "promociones"));
}

export async function ownerRequestPlan(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase, user } = await requireBusinessOwner(lang, businessId);
  const plan = str(form, "plan");
  const back = panel(lang, businessId, "plan");
  if (!["free", "pro", "plus"].includes(plan)) redirect(`${back}?error=planError`);
  const { error } = await supabase.rpc("owner_request_plan", { p_business: businessId, p_plan: plan });
  if (error) redirect(`${back}?error=planError`);
  const { data: b } = await supabase.from("businesses").select("name").eq("id", businessId).single();
  await notifyAdmin(`Petición de plan ${plan.toUpperCase()}: ${b?.name}`, [
    `Negocio: ${b?.name}`, `Cuenta: ${user.email}`, `Plan pedido: ${plan}`,
    "Todavía no hay cobros. Contacta con el negocio y cambia el plan en /admin si procede.",
  ]);
  redirect(`${back}?ok=planRequested`);
}

export async function ownerLeaveBusiness(form: FormData) {
  const lang = langOf(form);
  const businessId = str(form, "business_id");
  const { supabase } = await requireBusinessOwner(lang, businessId);
  await supabase.rpc("owner_leave_business", { p_business: businessId });
  redirect(`/${lang}/propietarios`);
}

