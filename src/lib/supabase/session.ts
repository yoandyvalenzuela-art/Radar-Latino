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
