/**
 * Revisión de la web pública de un negocio: solo la página de inicio, respetando robots.txt.
 * Mide presencia digital (no la calidad del negocio).
 */
import { matchWords, type Signal } from "./signals";

export type WebsiteChecks = {
  reachable: boolean;
  https: boolean;
  mobile_friendly: boolean;
  social_linked: boolean;
  online_shop_or_booking: boolean;
  recently_updated: boolean;
  has_hours: boolean;
  has_phone: boolean;
  spanish: boolean;
  blocked_by_robots: boolean;
};

const MAX_BYTES = 1_000_000;

export function robotsAllows(robotsTxt: string, userAgent: string, path = "/"): boolean {
  // Grupos según RFC 9309: si hay un grupo para nuestro agente, solo cuenta ese; si no, el de "*".
  const ua = userAgent.toLowerCase();
  const specific: { allow: boolean; path: string }[] = [];
  const generic: { allow: boolean; path: string }[] = [];
  let agents: string[] = [];
  let inRules = false;
  let hasSpecific = false;
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (inRules) agents = [];
      inRules = false;
      agents.push(value.toLowerCase());
      continue;
    }
    if (key !== "allow" && key !== "disallow") continue;
    inRules = true;
    const isSpecific = agents.some((a) => a !== "*" && a && ua.includes(a));
    if (isSpecific) hasSpecific = true;
    if (!value) continue;
    const rule = { allow: key === "allow", path: value };
    if (isSpecific) specific.push(rule);
    else if (agents.includes("*")) generic.push(rule);
  }
  const rules = hasSpecific ? specific : generic;
  const matching = rules.filter((r) => path.startsWith(r.path)).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return matching.length ? matching[0].allow : true;
}

export function analyzeHtml(html: string, finalUrl: string, lastModified: string | null, now = new Date()): { checks: Omit<WebsiteChecks, "reachable" | "blocked_by_robots">; signals: Signal[] } {
  const lower = html.toLowerCase();
  const year = now.getFullYear();
  const years = [...lower.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/g)].map((m) => Number(m[1]));
  const modifiedRecent = lastModified ? now.getTime() - Date.parse(lastModified) < 365 * 864e5 : false;
  const lang = lower.match(/<html[^>]*\blang=["']?([a-z]{2})/)?.[1] ?? null;
  const text = lower.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
  const words = matchWords(text);
  const spanishHits = (text.match(/\b(nuestros|nuestra|horario|contáctanos|contactanos|bienvenidos|productos|servicios|llámanos|reserva)\b/g) ?? []).length;
  const signals: Signal[] = [];
  if (lang === "es") signals.push({ kind: "website_language", value: "es", source: finalUrl });
  if (words.length) signals.push({ kind: "website_text", value: words.slice(0, 6).join(", "), source: finalUrl });
  return {
    checks: {
      https: finalUrl.startsWith("https://"),
      mobile_friendly: /<meta[^>]+name=["']viewport["'][^>]*width=device-width/.test(lower),
      social_linked: /(instagram\.com|facebook\.com|tiktok\.com|wa\.me|whatsapp\.com)/.test(lower),
      online_shop_or_booking: /(warenkorb|add to cart|in den warenkorb|carrito|checkout|reserv|booking|termin buchen|online-shop|onlineshop|tienda online|shopify|woocommerce)/.test(lower),
      recently_updated: modifiedRecent || years.some((y) => y >= year - 1),
      has_hours: /(öffnungszeiten|opening hours|horario|mo\s*[-–]\s*fr|lunes)/.test(text),
      has_phone: /(tel:|\+49|\b0\d{3,5}[\s/-]?\d{3,})/.test(lower),
      spanish: lang === "es" || spanishHits >= 3,
    },
    signals,
  };
}

export async function auditWebsite(
  url: string,
  opts: { userAgent: string; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<{ checks: WebsiteChecks; signals: Signal[] }> {
  const f = opts.fetchImpl ?? fetch;
  const empty: WebsiteChecks = {
    reachable: false, https: false, mobile_friendly: false, social_linked: false, online_shop_or_booking: false,
    recently_updated: false, has_hours: false, has_phone: false, spanish: false, blocked_by_robots: false,
  };
  let start: URL;
  try {
    start = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
  } catch {
    return { checks: empty, signals: [] };
  }
  const headers = { "User-Agent": opts.userAgent, Accept: "text/html" };
  const timeout = () => AbortSignal.timeout(opts.timeoutMs ?? 8000);
  try {
    const robots = await f(new URL("/robots.txt", start), { headers, signal: timeout() });
    if (robots.ok && !robotsAllows(await robots.text(), opts.userAgent, start.pathname || "/")) {
      return { checks: { ...empty, reachable: true, blocked_by_robots: true }, signals: [] };
    }
  } catch {
    // Sin robots.txt accesible: se permite (estándar).
  }
  try {
    const res = await f(start, { headers, redirect: "follow", signal: timeout() });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("html")) return { checks: empty, signals: [] };
    const reader = res.body?.getReader();
    let html = "";
    if (reader) {
      const dec = new TextDecoder();
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        html += dec.decode(value, { stream: true });
        if (size > MAX_BYTES) {
          await reader.cancel();
          break;
        }
      }
    }
    const { checks, signals } = analyzeHtml(html, res.url || start.toString(), res.headers.get("last-modified"));
    return { checks: { ...checks, reachable: true, blocked_by_robots: false }, signals };
  } catch {
    return { checks: empty, signals: [] };
  }
}
