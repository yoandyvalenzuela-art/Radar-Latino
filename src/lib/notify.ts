import "server-only";
import { env } from "@/lib/env";

type Mail = { to: string; subject: string; text: string; replyTo?: string };

/**
 * Envía un email con Resend. Devuelve true si se envió.
 * Sin RESEND_API_KEY solo lo registra en el log (útil en desarrollo) y devuelve false.
 */
export async function sendEmail(mail: Mail): Promise<boolean> {
  if (!env.resendApiKey) {
    console.warn(`[email sin enviar: falta RESEND_API_KEY] para ${mail.to}: ${mail.subject}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.emailFrom, to: [mail.to], subject: mail.subject, text: mail.text, reply_to: mail.replyTo }),
    });
    if (!res.ok) console.error(`[email] Resend respondió ${res.status}`);
    return res.ok;
  } catch (err) {
    console.error("[email] error al enviar", err);
    return false;
  }
}

/** Avisa al administrador. La solicitud ya está guardada; un fallo del email no la pierde. */
export async function notifyAdmin(subject: string, lines: string[]): Promise<void> {
  if (!env.adminEmail) {
    console.warn(`[aviso admin sin enviar: falta ADMIN_EMAIL] ${subject}`);
    return;
  }
  await sendEmail({ to: env.adminEmail, subject, text: lines.join("\n") });
}
