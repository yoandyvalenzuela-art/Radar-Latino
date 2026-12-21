import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { sessionClient } from "@/lib/supabase/session";
import { safeNext } from "@/lib/owner-form";

/**
 * Vuelta desde los enlaces de email de Supabase (confirmar cuenta, recuperar contraseña).
 * Acepta el flujo PKCE (?code=) y el de plantilla con token (?token_hash=&type=).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNext(params.get("next"), "/es/propietarios");
  const lang = next.startsWith("/de") ? "de" : "es";
  const supabase = await sessionClient();
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  let ok = false;
  if (code) ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  else if (tokenHash && type) ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  const target = ok ? next : `/${lang}/propietarios/acceso?error=linkInvalid`;
  return NextResponse.redirect(new URL(target, request.nextUrl.origin));
}
