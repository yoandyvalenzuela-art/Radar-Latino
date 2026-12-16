/** Validación de formularios públicos. Funciones puras, probadas en tests/validation.test.ts. */

export type FieldErrors = Record<string, string>;
export type ValidationResult<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^[+()\d\s/-]{5,40}$/;

function text(form: FormData, name: string): string {
  const v = form.get(name);
  return typeof v === "string" ? v.trim() : "";
}

function optional(value: string): string | null {
  return value === "" ? null : value;
}

export function normalizeWebsite(value: string): string | null {
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Trampa para robots: campo oculto que una persona deja vacío, y tiempo mínimo para rellenar. */
export function looksLikeSpam(form: FormData, now = Date.now()): boolean {
  if (text(form, "company_website")) return true;
  const started = Number(text(form, "started_at"));
  return !Number.isFinite(started) || now - started < 3000;
}

export type SubmissionInput = {
  business_name: string;
  city: string;
  category_id: number | null;
  website: string | null;
  phone: string | null;
  description: string | null;
  submitter_name: string;
  submitter_email: string;
  is_owner: boolean;
};

export function validateSubmission(form: FormData): ValidationResult<SubmissionInput> {
  const errors: FieldErrors = {};
  const business_name = text(form, "business_name");
  const city = text(form, "city");
  const categoryRaw = text(form, "category_id");
  const websiteRaw = text(form, "website");
  const phone = text(form, "phone");
  const description = text(form, "description");
  const submitter_name = text(form, "submitter_name");
  const submitter_email = text(form, "submitter_email").toLowerCase();

  if (business_name.length < 2 || business_name.length > 120) errors.business_name = "required";
  if (city.length < 2 || city.length > 80) errors.city = "required";
  const category_id = categoryRaw ? Number(categoryRaw) : null;
  if (category_id !== null && (!Number.isInteger(category_id) || category_id <= 0)) errors.category_id = "invalid";
  const website = normalizeWebsite(websiteRaw);
  if (websiteRaw && !website) errors.website = "invalid";
  if (phone && !PHONE_RE.test(phone)) errors.phone = "invalid";
  if (description.length > 2000) errors.description = "too_long";
  if (submitter_name.length < 2 || submitter_name.length > 120) errors.submitter_name = "required";
  if (!EMAIL_RE.test(submitter_email)) errors.submitter_email = "invalid";
  if (form.get("privacy") !== "on") errors.privacy = "required";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      business_name,
      city,
      category_id,
      website,
      phone: optional(phone),
      description: optional(description),
      submitter_name,
      submitter_email,
      is_owner: form.get("is_owner") === "on",
    },
  };
}

export type ClaimInput = {
  business_name: string;
  city: string;
  claimant_name: string;
  claimant_email: string;
  claimant_phone: string | null;
  role_in_business: string | null;
  message: string | null;
};

export function validateClaim(form: FormData): ValidationResult<ClaimInput> {
  const errors: FieldErrors = {};
  const business_name = text(form, "business_name");
  const city = text(form, "city");
  const claimant_name = text(form, "claimant_name");
  const claimant_email = text(form, "claimant_email").toLowerCase();
  const claimant_phone = text(form, "claimant_phone");
  const role_in_business = text(form, "role_in_business");
  const message = text(form, "message");

  if (business_name.length < 2 || business_name.length > 120) errors.business_name = "required";
  if (city.length < 2 || city.length > 80) errors.city = "required";
  if (claimant_name.length < 2 || claimant_name.length > 120) errors.claimant_name = "required";
  if (!EMAIL_RE.test(claimant_email)) errors.claimant_email = "invalid";
  if (claimant_phone && !PHONE_RE.test(claimant_phone)) errors.claimant_phone = "invalid";
  if (role_in_business.length > 80) errors.role_in_business = "too_long";
  if (message.length > 2000) errors.message = "too_long";
  if (form.get("privacy") !== "on") errors.privacy = "required";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    data: {
      business_name,
      city,
      claimant_name,
      claimant_email,
      claimant_phone: optional(claimant_phone),
      role_in_business: optional(role_in_business),
      message: optional(message),
    },
  };
}

/**
 * Interpreta lo que el visitante escribe en "Ciudad o código postal".
 * Un código postal alemán de 5 cifras filtra por sus 3 primeras cifras (zona cercana).
 */
export function parseLocationInput(
  input: string,
  cities: { slug: string; name: string }[],
): { citySlug?: string; postalPrefix?: string; unknown?: string } {
  const value = input.trim();
  if (!value) return {};
  if (/^\d{5}$/.test(value)) return { postalPrefix: value.slice(0, 3) };
  const norm = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/ß/g, "ss");
  const wanted = norm(value);
  const match =
    cities.find((c) => norm(c.name) === wanted || c.slug === wanted) ??
    cities.find((c) => norm(c.name).startsWith(wanted));
  return match ? { citySlug: match.slug } : { unknown: value };
}

export type ContactInput = { name: string; email: string; phone: string | null; message: string; kind: "contact_form" | "quote" | "reservation" };

export function validateContact(form: FormData): ValidationResult<ContactInput> {
  const errors: FieldErrors = {};
  const name = text(form, "name");
  const email = text(form, "email").toLowerCase();
  const phone = text(form, "phone");
  const message = text(form, "message");
  const kind = text(form, "kind") as ContactInput["kind"];
  if (name.length < 2 || name.length > 120) errors.name = "required";
  if (!EMAIL_RE.test(email)) errors.email = "invalid";
  if (phone && !PHONE_RE.test(phone)) errors.phone = "invalid";
  if (message.length < 5) errors.message = "required";
  if (message.length > 2000) errors.message = "too_long";
  if (!["contact_form", "quote", "reservation"].includes(kind)) errors.kind = "invalid";
  if (form.get("privacy") !== "on") errors.privacy = "required";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { name, email, phone: optional(phone), message, kind } };
}

export type DataRequestInput = { kind: "rectification" | "erasure" | "objection" | "access"; requester_name: string; requester_email: string; details: string | null };

export function validateDataRequest(form: FormData): ValidationResult<DataRequestInput> {
  const errors: FieldErrors = {};
  const kind = text(form, "kind") as DataRequestInput["kind"];
  const requester_name = text(form, "requester_name");
  const requester_email = text(form, "requester_email").toLowerCase();
  const details = text(form, "details");
  if (!["rectification", "erasure", "objection", "access"].includes(kind)) errors.kind = "required";
  if (requester_name.length < 2 || requester_name.length > 120) errors.requester_name = "required";
  if (!EMAIL_RE.test(requester_email)) errors.requester_email = "invalid";
  if (details.length > 2000) errors.details = "too_long";
  if (form.get("privacy") !== "on") errors.privacy = "required";
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, data: { kind, requester_name, requester_email, details: optional(details) } };
}
