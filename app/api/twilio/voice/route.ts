import { businessByTwilioNumber } from "@/lib/inbound";
import { escapeXml, readTwilioRequest, xml } from "@/lib/twilio/verify";

/** Twilio Voice webhook: "A call comes in" -> POST {PUBLIC_BASE_URL}/api/twilio/voice */
export async function POST(req: Request) {
  const p = await readTwilioRequest(req);
  if (!p) return new Response("Forbidden", { status: 403 });
  const biz = await businessByTwilioNumber(p.To);
  if (!biz) return xml("<Say>Sorry, this number isn't set up yet.</Say><Hangup/>");
  return xml(
    `<Gather input="speech" action="/api/twilio/voice/gather" method="POST" speechTimeout="auto" language="en-US">` +
      `<Say voice="Polly.Joanna-Neural">${escapeXml(biz.greeting)}</Say></Gather>` +
      `<Say>Sorry, I didn't catch that. Goodbye.</Say>`,
  );
}
