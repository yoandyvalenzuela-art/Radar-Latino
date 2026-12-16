import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Cliente público (clave publicable). Respeta las reglas por filas:
 * solo lee negocios publicados y solo puede crear solicitudes.
 */
export function publicClient() {
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
