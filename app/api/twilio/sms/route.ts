import { businessByTwilioNumber, handleInbound } from "@/lib/inbound";
import { escapeXml, readTwilioRequest, xml } from "@/lib/twilio/verify";

/** Twilio Messaging webhook: set "A message comes in" to POST {PUBLIC_BASE_URL}/api/twilio/sms */
export async function POST(req: Request) {
  const p = await readTwilioRequest(req);
  if (!p) return new Response("Forbidden", { status: 403 });
  const biz = await businessByTwilioNumber(p.To);
  if (!biz || !p.Body) return xml("");
  try {
    const r = await handleInbound({ business: biz, channel: "sms", externalId: p.From, text: p.Body });
    return xml(r.reply ? `<Message>${escapeXml(r.reply)}</Message>` : "");
  } catch (e) {
    console.error("[sms]", e);
    return xml(`<Message>Sorry, we can't reply right now. Please call ${escapeXml(biz.name)} directly.</Message>`);
  }
}
