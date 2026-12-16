import { NextResponse, type NextRequest } from "next/server";
import { publicClient } from "@/lib/supabase/server";
import { buildTarget, type ClickKind } from "@/lib/links";

/**
 * Registra un clic (solo tipo y fecha, sin datos personales) y redirige al canal del negocio.
 * El destino se calcula desde la base de datos: nunca se acepta una URL externa en la petición.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("n") ?? "";
  const kind = (params.get("t") ?? "") as ClickKind;
  const net = params.get("red") ?? undefined;
  const lang = params.get("l") === "de" ? "de" : "es";
  const db = publicClient();
  const { data: b } = await db
    .from("businesses")
    .select("id, phone, whatsapp, website, online_shop_url, booking_url, social_links, street_address, postal_code, show_address, name, cities(name)")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!b) return NextResponse.redirect(new URL(`/${lang}`, request.url));
  const { data: loc } = await db.rpc("business_coordinates", { p_id: b.id });
  const target = buildTarget(kind, {
    ...b,
    city: (b.cities as unknown as { name: string } | null)?.name ?? null,
    coords: loc?.[0] ?? null,
    social_links: (b.social_links ?? {}) as Record<string, string>,
  }, { net, lang });
  if (!target) return NextResponse.redirect(new URL(`/${lang}/negocio/${slug}`, request.url));
  const isPrefetch = request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
  if (!isPrefetch) await db.rpc("track_click", { p_business_id: b.id, p_kind: kind === "instagram" ? "social" : kind });
  return NextResponse.redirect(target, 302);
}
