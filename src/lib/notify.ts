import "server-only";
import { env } from "@/lib/env";

/** Avisa al administrador por email (Resend). Sin clave configurada, solo deja constancia en el log. */
export async function notifyAdmin(subject: string, lines: string[]): Promise<void> {
  const body = lines.join("\n");
  if (!env.resendApiKey || !env.adminEmail) {
    console.warn(`[aviso admin sin enviar: falta RESEND_API_KEY o ADMIN_EMAIL] ${subject}`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.emailFrom, to: [env.adminEmail], subject, text: body }),
    });
    if (!res.ok) console.error(`[aviso admin] Resend respondió ${res.status}`);
  } catch (err) {
    // La solicitud ya está guardada en la base de datos; un fallo del email no debe perderla.
    console.error("[aviso admin] error al enviar", err);
  }
}
