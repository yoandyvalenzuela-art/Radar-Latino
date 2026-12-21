import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name}. Revisa .env.example.`);
  return value;
}

export const env = {
  get supabaseUrl() {
    return required("SUPABASE_URL");
  },
  get supabasePublishableKey() {
    return required("SUPABASE_PUBLISHABLE_KEY");
  },
  get siteUrl() {
    return process.env.SITE_URL ?? "http://localhost:3000";
  },
  adminEmail: process.env.ADMIN_EMAIL,
  resendApiKey: process.env.RESEND_API_KEY,
  emailFrom: process.env.EMAIL_FROM ?? "RADAR LATINO <onboarding@resend.dev>",
  impressum: {
    name: process.env.IMPRESSUM_NAME,
    street: process.env.IMPRESSUM_STREET,
    city: process.env.IMPRESSUM_CITY,
    email: process.env.IMPRESSUM_EMAIL,
    phone: process.env.IMPRESSUM_PHONE,
  },
};
