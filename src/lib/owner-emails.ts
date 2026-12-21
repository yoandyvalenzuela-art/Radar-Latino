import "server-only";
import { env } from "@/lib/env";

type Lang = "es" | "de";
const L = (l: string | null | undefined): Lang => (l === "de" ? "de" : "es");

/** Email con el código de verificación, enviado al email público del negocio. */
export function claimCodeEmail(locale: string, businessName: string, code: string) {
  const texts = {
    es: {
      subject: `Código para gestionar ${businessName} en Radar Latino`,
      text: [
        `Alguien ha pedido gestionar la ficha de ${businessName} en Radar Latino.`,
        "",
        `Código: ${code}`,
        "",
        "Caduca en 30 minutos. Si no lo has pedido tú, ignora este email: sin el código nadie obtiene acceso.",
        `${env.siteUrl}/es/privacidad`,
      ],
    },
    de: {
      subject: `Code zur Verwaltung von ${businessName} auf Radar Latino`,
      text: [
        `Jemand möchte den Eintrag von ${businessName} auf Radar Latino verwalten.`,
        "",
        `Code: ${code}`,
        "",
        "Der Code ist 30 Minuten gültig. Wenn du das nicht angefordert hast, ignoriere diese E-Mail: Ohne den Code bekommt niemand Zugriff.",
        `${env.siteUrl}/de/privacidad`,
      ],
    },
  }[L(locale)];
  return { subject: texts.subject, text: texts.text.join("\n") };
}

/** Respuesta a quien reclamó una ficha, cuando el administrador la aprueba o la rechaza. */
export function claimReviewedEmail(locale: string, businessName: string, approved: boolean, note: string | null) {
  const l = L(locale);
  const link = `${env.siteUrl}/${l}/propietarios`;
  const texts = {
    es: approved
      ? { subject: `Ya puedes gestionar ${businessName}`, body: [`Hemos aprobado tu reclamación de ${businessName}.`, `Entra en tu panel: ${link}`] }
      : { subject: `Tu reclamación de ${businessName}`, body: [`No hemos podido verificar que gestionas ${businessName}.`, "Responde a este email si crees que es un error."] },
    de: approved
      ? { subject: `Du kannst ${businessName} jetzt verwalten`, body: [`Wir haben deine Anfrage für ${businessName} genehmigt.`, `Zu deinem Bereich: ${link}`] }
      : { subject: `Deine Anfrage für ${businessName}`, body: [`Wir konnten nicht bestätigen, dass du ${businessName} verwaltest.`, "Antworte auf diese E-Mail, wenn du glaubst, dass das ein Fehler ist."] },
  }[l];
  return { subject: texts.subject, text: [...texts.body, ...(note ? ["", note] : [])].join("\n") };
}
