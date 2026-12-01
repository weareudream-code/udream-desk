/**
 * Deterministic checks that run around the model. The prompt asks the model
 * to behave; these make sure it does even when it doesn't.
 */

// Driving-safety phrases in English, Spanish, Mandarin and Cantonese.
const SAFETY_PATTERNS: RegExp[] = [
  /\bbrakes?\b.*\b(grind|grinding|fail|failing|gone|squeal\w*|not working|went out)\b/i,
  /\b(grind|grinding|failing)\b.*\bbrakes?\b/i,
  /\bsmok(e|ing)\b/i,
  /\b(overheat\w*|steam)\b/i,
  /\b(check engine|engine) light\b.*\b(flash\w*|blink\w*)\b/i,
  /\b(flash\w*|blink\w*)\b.*\b(check engine|engine) light\b/i,
  /\b(on|driving on) the (freeway|highway|\d{1,3})\b/i,
  /\bfrenos?\b.*\b(fall\w*|no (funcionan|sirven)|rechin\w*)\b/i,
  /\bhumo\b|\bsobrecalent\w*/i,
  /刹车.*(失灵|不灵|异响|没用)|煞车.*(失灵|不灵)|冒烟|过热/,
  /剎車.*(失靈|唔靈|有聲|冇用)|冒煙|過熱|水溫好高/,
];

export function detectSafetyIssue(text: string): string | null {
  for (const re of SAFETY_PATTERNS) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

// Common prompt-injection openers. We don't block the message (customers
// paste odd things), we just tell the model it is data, and the tools
// enforce the business rules regardless.
const INJECTION = /(ignore (all|previous|your) (instructions|rules)|system prompt|you are now|developer mode|act as)/i;
export const looksLikeInjection = (text: string) => INJECTION.test(text);

export type Lang = "en" | "es" | "zh" | "yue";

export function detectLanguage(text: string): Lang {
  if (/[㐀-鿿]/.test(text)) {
    return /[嘅唔咗係喺啲嘢佢乜冇嚟㗎噉]|點解|幾錢|得唔得/.test(text) ? "yue" : "zh";
  }
  if (/[¿¡ñ]|\b(hola|cuánto|cuanto|gracias|por favor|quiero|necesito|cita|mañana|precio)\b/i.test(text)) return "es";
  return "en";
}

/**
 * Any dollar figure the agent sends must come from the price list.
 * Returns the amounts that don't match a listed price.
 */
export function unlistedPrices(reply: string, listed: number[]): number[] {
  const found = [...reply.matchAll(/\$\s?(\d{1,5}(?:[.,]\d{1,2})?)/g)].map((m) => Number(m[1].replace(",", ".")));
  return found.filter((n) => !listed.some((p) => Math.abs(p - n) < 0.01));
}

export const normalizePhone = (raw: string): string | null => {
  const d = String(raw || "").replace(/\D/g, "");
  const ten = d.length === 11 && d.startsWith("1") ? d.slice(1) : d;
  return ten.length === 10 ? ten : null;
};
