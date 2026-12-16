/** URL pública de una foto del bucket business-photos. */
export function photoUrl(path: string): string {
  const base = process.env.SUPABASE_URL;
  return `${base}/storage/v1/object/public/business-photos/${path.split("/").map(encodeURIComponent).join("/")}`;
}
