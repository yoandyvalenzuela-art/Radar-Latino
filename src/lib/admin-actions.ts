"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin, sessionClient } from "@/lib/supabase/session";
import { parseBusinessForm } from "@/lib/business-form";
import type { FieldErrors } from "@/lib/validation";
import { sendEmail } from "@/lib/notify";
import { claimReviewedEmail } from "@/lib/owner-emails";

export type AdminFormState = { status: "idle" | "invalid" | "error"; errors?: FieldErrors; message?: string };

export async function signIn(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const supabase = await sessionClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { status: "error", message: "Email o contraseña incorrectos." };
  redirect("/admin");
}

export async function signOut() {
  const supabase = await sessionClient();
  await supabase.auth.signOut();
  redirect("/admin/acceso");
}

export async function saveBusiness(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const { supabase } = await requireAdmin();
  const parsed = parseBusinessForm(form);
  if (!parsed.ok) return { status: "invalid", errors: parsed.errors };
  const { candidate_id, ...payload } = parsed.data;
  const { data: id, error } = await supabase.rpc("admin_save_business", { p: payload });
  if (error) {
    const message = error.code === "23505" ? "Ya existe un negocio con esa dirección (slug). Cambia el slug." : error.message;
    return { status: "error", message };
  }
  if (candidate_id) await supabase.rpc("link_candidate", { p_candidate: candidate_id, p_business: id });
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${id}?guardado=1`);
}

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function uploadPhoto(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const businessId = String(form.get("business_id"));
  const file = form.get("photo");
  if (!(file instanceof File) || !PHOTO_TYPES[file.type] || file.size > MAX_PHOTO_BYTES || file.size === 0) {
    redirect(`/admin/negocios/${businessId}?foto=invalida`);
  }
  if (form.get("rights") !== "on") redirect(`/admin/negocios/${businessId}?foto=derechos`);
  const path = `${businessId}/${crypto.randomUUID()}.${PHOTO_TYPES[file.type]}`;
  const up = await supabase.storage.from("business-photos").upload(path, file, { contentType: file.type });
  if (up.error) redirect(`/admin/negocios/${businessId}?foto=error`);
  const { count } = await supabase.from("photos").select("id", { count: "exact", head: true }).eq("business_id", businessId);
  await supabase.from("photos").insert({
    business_id: businessId, storage_path: path, sort_order: count ?? 0, uploaded_by: user.id, rights_confirmed: true,
    alt_es: String(form.get("alt_es") ?? "") || null, alt_de: String(form.get("alt_de") ?? "") || null,
  });
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${businessId}?foto=ok`);
}

export async function deletePhoto(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(form.get("photo_id"));
  const businessId = String(form.get("business_id"));
  const { data } = await supabase.from("photos").select("storage_path").eq("id", id).single();
  if (data) {
    await supabase.storage.from("business-photos").remove([data.storage_path]);
    await supabase.from("photos").delete().eq("id", id);
  }
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${businessId}`);
}

export async function setRequestStatus(form: FormData) {
  const { supabase } = await requireAdmin();
  const table = String(form.get("table"));
  if (!["business_submissions", "claims", "data_requests"].includes(table)) return;
  const status = String(form.get("status"));
  if (!["in_review", "accepted", "rejected", "done"].includes(status)) return;
  await supabase.from(table).update({ status }).eq("id", String(form.get("id")));
  revalidatePath("/admin");
}

export async function addOffer(form: FormData) {
  const { supabase } = await requireAdmin();
  const businessId = String(form.get("business_id"));
  const v = (k: string) => String(form.get(k) ?? "").trim().slice(0, 300) || null;
  if (!v("title_es") && !v("title_de")) redirect(`/admin/negocios/${businessId}`);
  await supabase.from("offers").insert({
    business_id: businessId, title_es: v("title_es"), title_de: v("title_de"),
    description_es: v("description_es"), description_de: v("description_de"), valid_from: v("valid_from"), valid_until: v("valid_until"),
  });
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${businessId}`);
}

export async function deleteOffer(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("offers").delete().eq("id", String(form.get("offer_id")));
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${String(form.get("business_id"))}`);
}

export async function savePlanPrices(form: FormData) {
  const { supabase } = await requireAdmin();
  for (const code of ["pro", "plus"] as const) {
    const euros = Number(String(form.get(code) ?? "").replace(",", "."));
    if (Number.isFinite(euros) && euros >= 0 && euros < 10000) {
      await supabase.from("plans").update({ monthly_price_cents: Math.round(euros * 100) }).eq("code", code);
    }
  }
  for (const code of ["free", "pro", "plus"] as const) {
    const n = (k: string) => {
      const v = Number(form.get(`${code}_${k}`));
      return Number.isInteger(v) && v >= 0 && v <= 100 ? v : 0;
    };
    const b = (k: string) => form.get(`${code}_${k}`) === "on";
    await supabase.from("plans").update({
      limits: {
        max_photos: n("max_photos"), max_offers: n("max_offers"), extended_profile: b("extended_profile"),
        social_links: b("social_links"), stats: b("stats"), contact_stats: b("contact_stats"),
      },
    }).eq("code", code);
  }
  revalidatePath("/admin/planes");
  redirect("/admin/planes?guardado=1");
}

// Propietarios (etapa 5) ---------------------------------------------------------------------

export async function reviewClaim(form: FormData) {
  const { supabase } = await requireAdmin();
  const approve = form.get("decision") === "approve";
  const note = String(form.get("note") ?? "").trim().slice(0, 500) || null;
  const { data, error } = await supabase.rpc("admin_review_claim", { p_claim: String(form.get("id")), p_approve: approve, p_note: note });
  if (error) redirect(`/admin?reclamacion=error`);
  const r = data?.[0] as { claimant_email: string; locale: string; business_name: string } | undefined;
  if (r) {
    const mail = claimReviewedEmail(r.locale, r.business_name, approve, note);
    await sendEmail({ to: r.claimant_email, subject: mail.subject, text: mail.text });
  }
  revalidatePath("/admin");
  redirect(`/admin?reclamacion=${approve ? "aprobada" : "rechazada"}`);
}

export async function setBusinessPlan(form: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(form.get("business_id"));
  const plan = String(form.get("plan"));
  if (!["free", "pro", "plus"].includes(plan)) redirect(`/admin/negocios/${id}`);
  await supabase.rpc("admin_set_plan", { p_business: id, p_plan: plan });
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${id}?plan=ok`);
}

export async function removeOwner(form: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = String(form.get("business_id"));
  const userId = String(form.get("user_id"));
  await supabase.from("business_owners").delete().eq("business_id", id).eq("user_id", userId);
  await supabase.from("audit_log").insert({ actor: user.id, action: "remove_owner", entity: "business", entity_id: id, after: { user_id: userId } });
  redirect(`/admin/negocios/${id}`);
}

export async function closePlanRequest(form: FormData) {
  const { supabase } = await requireAdmin();
  await supabase.from("plan_requests").update({ status: "rejected" }).eq("id", String(form.get("id")));
  revalidatePath("/admin");
  redirect("/admin");
}
