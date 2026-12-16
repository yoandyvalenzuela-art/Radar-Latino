"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin, sessionClient } from "@/lib/supabase/session";
import { parseBusinessForm } from "@/lib/business-form";
import type { FieldErrors } from "@/lib/validation";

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
  const { data: id, error } = await supabase.rpc("admin_save_business", { p: parsed.data });
  if (error) {
    const message = error.code === "23505" ? "Ya existe un negocio con esa dirección (slug). Cambia el slug." : error.message;
    return { status: "error", message };
  }
  revalidatePath("/", "layout");
  redirect(`/admin/negocios/${id}?guardado=1`);
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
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
