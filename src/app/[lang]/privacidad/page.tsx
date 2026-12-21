import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { env } from "@/lib/env";

type Section = { h: string; p: string[] };

const content: Record<"es" | "de", Section[]> = {
  es: [
    { h: "Responsable", p: ["El responsable del tratamiento es la persona indicada en el Impressum."] },
    { h: "Visitas a la web", p: [
      "Radar Latino no usa cookies de seguimiento ni herramientas de publicidad. El proveedor de alojamiento registra datos técnicos (dirección IP, fecha, página solicitada) para servir la web y protegerla de ataques, durante un tiempo limitado (art. 6.1.f RGPD).",
      "Las estadísticas de visitas de cada ficha se cuentan de forma agregada, sin guardar la IP ni identificar a la persona.",
    ] },
    { h: "Formularios", p: [
      "Cuando propones un negocio o reclamas una ficha guardamos los datos del formulario para revisar la solicitud y responderte (art. 6.1.b y 6.1.f RGPD). Se borran a los 12 meses de cerrar la solicitud, salvo que pasen a formar parte de una ficha con tu acuerdo.",
    ] },
    { h: "Cuentas de propietario", p: [
      "Si creas una cuenta para gestionar tu negocio guardamos tu nombre, tu email y una contraseña cifrada (art. 6.1.b RGPD). Para comprobar que gestionas el negocio podemos enviar un código al email público de la ficha o llamar a su teléfono público. Las reclamaciones se guardan con tus datos hasta 12 meses después de resolverlas.",
      "Los cambios que haces en la ficha quedan registrados (quién y cuándo) para poder corregir errores o abusos. Puedes borrar tu cuenta en cualquier momento desde «Mi cuenta»: se eliminan tu cuenta, tus reclamaciones y tu acceso a las fichas.",
    ] },
    { h: "Datos de negocios", p: [
      "Publicamos datos comerciales que los propios negocios han hecho públicos (nombre, dirección comercial, teléfono, web), por interés legítimo en dar visibilidad a pequeños negocios (art. 6.1.f RGPD). Registramos de qué fuente procede cada dato.",
      "Cuando publicamos una ficha que no nos ha enviado el propio negocio, se lo comunicamos en el plazo de un mes (art. 14 RGPD). El negocio puede corregir, oponerse o pedir la retirada en cualquier momento.",
    ] },
    { h: "Proveedores", p: [
      "Usamos proveedores con contrato de encargo de tratamiento: Supabase (base de datos, alojada en la UE), el proveedor de alojamiento web, Resend (emails) y, más adelante, Stripe (pagos). Los mapas usan OpenStreetMap.",
    ] },
    { h: "Tus derechos", p: [
      "Tienes derecho de acceso, rectificación, supresión, limitación, portabilidad y oposición, y a reclamar ante una autoridad de control (en Baden-Württemberg: LfDI Baden-Württemberg). Escríbenos al email del Impressum.",
    ] },
  ],
  de: [
    { h: "Verantwortlicher", p: ["Verantwortlich für die Datenverarbeitung ist die im Impressum genannte Person."] },
    { h: "Besuch der Website", p: [
      "Radar Latino verwendet keine Tracking-Cookies und keine Werbe-Tools. Der Hosting-Anbieter protokolliert technische Daten (IP-Adresse, Datum, aufgerufene Seite), um die Website auszuliefern und vor Angriffen zu schützen, für begrenzte Zeit (Art. 6 Abs. 1 lit. f DSGVO).",
      "Besuche einzelner Einträge werden nur zusammengefasst gezählt, ohne IP-Adresse und ohne Personenbezug.",
    ] },
    { h: "Formulare", p: [
      "Wenn du ein Unternehmen vorschlägst oder einen Eintrag übernehmen möchtest, speichern wir die Formulardaten, um die Anfrage zu prüfen und dir zu antworten (Art. 6 Abs. 1 lit. b und f DSGVO). Sie werden 12 Monate nach Abschluss der Anfrage gelöscht, sofern sie nicht mit deinem Einverständnis Teil eines Eintrags werden.",
    ] },
    { h: "Inhaberkonten", p: [
      "Wenn du ein Konto zur Verwaltung deines Unternehmens erstellst, speichern wir deinen Namen, deine E-Mail-Adresse und ein verschlüsseltes Passwort (Art. 6 Abs. 1 lit. b DSGVO). Um zu prüfen, dass du das Unternehmen verwaltest, können wir einen Code an die öffentliche E-Mail-Adresse des Eintrags senden oder die öffentliche Telefonnummer anrufen. Anfragen werden mit deinen Daten bis zu 12 Monate nach ihrer Bearbeitung gespeichert.",
      "Änderungen am Eintrag werden protokolliert (wer und wann), um Fehler oder Missbrauch korrigieren zu können. Du kannst dein Konto jederzeit unter „Mein Konto“ löschen: Konto, Anfragen und Zugriff auf Einträge werden entfernt.",
    ] },
    { h: "Unternehmensdaten", p: [
      "Wir veröffentlichen geschäftliche Angaben, die die Unternehmen selbst öffentlich gemacht haben (Name, Geschäftsadresse, Telefon, Website), aufgrund unseres berechtigten Interesses, kleinen Unternehmen Sichtbarkeit zu geben (Art. 6 Abs. 1 lit. f DSGVO). Zu jeder Angabe speichern wir die Quelle.",
      "Veröffentlichen wir einen Eintrag, den das Unternehmen nicht selbst eingereicht hat, informieren wir es innerhalb eines Monats (Art. 14 DSGVO). Das Unternehmen kann jederzeit berichtigen, widersprechen oder die Entfernung verlangen.",
    ] },
    { h: "Dienstleister", p: [
      "Wir nutzen Auftragsverarbeiter: Supabase (Datenbank, Hosting in der EU), den Webhosting-Anbieter, Resend (E-Mails) und später Stripe (Zahlungen). Karten basieren auf OpenStreetMap.",
    ] },
    { h: "Deine Rechte", p: [
      "Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch sowie auf Beschwerde bei einer Aufsichtsbehörde (in Baden-Württemberg: LfDI Baden-Württemberg). Schreib uns an die E-Mail im Impressum.",
    ] },
  ],
};

export async function generateMetadata({ params }: PageProps<"/[lang]/privacidad">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).legal.privacyTitle };
}

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacidad">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">{dict.legal.privacyTitle}</h1>
      {env.impressum.name && <p className="mt-2 text-muted">{env.impressum.name} · {env.impressum.email}</p>}
      {content[lang].map((s) => (
        <section key={s.h} className="mt-8">
          <h2 className="text-xl font-bold">{s.h}</h2>
          {s.p.map((p) => <p key={p.slice(0, 20)} className="mt-3 leading-relaxed">{p}</p>)}
        </section>
      ))}
    </div>
  );
}
