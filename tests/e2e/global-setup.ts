import { createClient } from "@supabase/supabase-js";

export const ADMIN = { email: "admin-e2e@radarlatino.test", password: "prueba-admin-1234" };

/** Crea (si no existe) un administrador de pruebas en la base de datos local. */
export default async function globalSetup() {
  const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { data: list } = await admin.auth.admin.listUsers();
  let user = list.users.find((u) => u.email === ADMIN.email);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({ ...ADMIN, email_confirm: true });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await admin.from("profiles").update({ role: "admin" }).eq("id", user!.id);
  if (error) throw error;
}
