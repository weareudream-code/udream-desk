import twilio from "twilio";

/** Parses a Twilio webhook form body and verifies its signature. */
export async function readTwilioRequest(req: Request): Promise<Record<string, string> | null> {
  const form = await req.formData();
  const params: Record<string, string> = {};
  form.forEach((v, k) => (params[k] = String(v)));
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token) return process.env.NODE_ENV === "production" ? null : params; // allow local testing without Twilio
  const base = process.env.PUBLIC_BASE_URL ?? "";
  const url = base + new URL(req.url).pathname + new URL(req.url).search;
  const ok = twilio.validateRequest(token, req.headers.get("x-twilio-signature") ?? "", url, params);
  return ok ? params : null;
}

export const xml = (body: string) =>
  new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`, { headers: { "Content-Type": "text/xml" } });

export const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** Twilio <Say>/<Gather> language codes for the agent's languages. */
export const voiceLang = (lang: string | null) => ({ es: "es-US", zh: "cmn-CN", yue: "yue-HK" })[lang ?? ""] ?? "en-US";
