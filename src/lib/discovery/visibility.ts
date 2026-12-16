/** Nivel de presencia digital 1–4 con criterios objetivos. No mide calidad ni popularidad. */

export type VisibilityInput = {
  has_website: boolean;
  mobile_friendly: boolean;
  https: boolean;
  hours_and_address: boolean;
  phone_or_whatsapp: boolean;
  complete_map_profile: boolean;
  social_linked: boolean;
  recently_updated: boolean;
  online_shop_or_booking: boolean;
};

export const DEFAULT_WEIGHTS: Record<keyof VisibilityInput, number> = {
  has_website: 2, mobile_friendly: 1, https: 1, hours_and_address: 1, phone_or_whatsapp: 1,
  complete_map_profile: 1, social_linked: 1, recently_updated: 1, online_shop_or_booking: 1,
};

export function visibilityScore(input: VisibilityInput, weights: Partial<Record<keyof VisibilityInput, number>> = {}) {
  const w = { ...DEFAULT_WEIGHTS, ...weights };
  const max = Object.values(w).reduce((a, b) => a + b, 0);
  const raw = (Object.keys(w) as (keyof VisibilityInput)[]).reduce((sum, k) => sum + (input[k] ? w[k] : 0), 0);
  const score = Math.round((raw / max) * 10);
  const level = score <= 2 ? 1 : score <= 4 ? 2 : score <= 7 ? 3 : 4;
  return { score, level: level as 1 | 2 | 3 | 4 };
}
