import { NextResponse, type NextRequest } from "next/server";
import { runGoogleIdDiscovery, runOsmDiscovery, serviceClient } from "@/lib/discovery/run";

export const maxDuration = 300;

/**
 * Tarea programada (Vercel Cron). Cada ejecución revisa UNA ciudad: la que lleva más tiempo sin revisarse.
 * Protegida con CRON_SECRET: Vercel envía "Authorization: Bearer <CRON_SECRET>".
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "no autorizado" }, { status: 401 });
  }
  const city = request.nextUrl.searchParams.get("ciudad") ?? undefined;
  const osm = await runOsmDiscovery({ citySlug: city });
  const google = await runGoogleIdDiscovery({ citySlug: city });
  // Mantenimiento: borra los datos personales de mensajes de contacto con más de 90 días.
  const { data: purged } = await serviceClient().rpc("purge_old_lead_payloads");
  return NextResponse.json({ osm, google, purgedContactMessages: purged ?? 0 });
}
