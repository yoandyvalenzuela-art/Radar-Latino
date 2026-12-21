import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readLimits } from "@/lib/owner-form";

/** Límites del plan actual de un negocio (desde la tabla plans). */
export async function limitsFor(supabase: SupabaseClient, businessId: string) {
  const { data } = await supabase.rpc("business_limits", { p_business: businessId });
  return readLimits(data);
}
