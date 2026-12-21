import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/** Cliente con la sesión del usuario (cookies). Las reglas por filas deciden qué puede hacer. */
export async function sessionClient() {
  const store = await cookies();
  return createServerClient(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // En un componente de servidor no se pueden escribir cookies; se renuevan en la siguiente acción.
        }
      },
    },
  });
}

/** Exige un administrador; si no lo es, lleva al acceso. */
export async function requireAdmin() {
  const supabase = await sessionClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/acceso");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/admin/acceso?error=no-admin");
  return { supabase, user };
}

/** Usuario con sesión iniciada (o null). */
export async function currentUser() {
  const supabase = await sessionClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

/** Exige una cuenta de propietario con sesión; si no, lleva al acceso de propietarios en su idioma. */
export async function requireOwner(lang: string, next?: string) {
  const { supabase, user } = await currentUser();
  if (!user) redirect(`/${lang}/propietarios/acceso${next ? `?next=${encodeURIComponent(next)}` : ""}`);
  return { supabase, user };
}

/** Exige que el usuario gestione ese negocio (propietario verificado). */
export async function requireBusinessOwner(lang: string, businessId: string) {
  const { supabase, user } = await requireOwner(lang);
  if (!/^[0-9a-f-]{36}$/.test(businessId)) redirect(`/${lang}/propietarios`);
  const { data: ok } = await supabase.rpc("is_business_owner", { p_business: businessId });
  if (!ok) redirect(`/${lang}/propietarios`);
  return { supabase, user };
}
