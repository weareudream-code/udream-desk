import { businessByTwilioNumber, handleInbound } from "@/lib/inbound";
import { escapeXml, readTwilioRequest, voiceLang, xml } from "@/lib/twilio/verify";
import { detectLanguage } from "@/lib/agent/safety";

/** Each spoken turn: speech -> agent -> spoken reply, then listen again. */
export async function POST(req: Request) {
  const p = await readTwilioRequest(req);
  if (!p) return new Response("Forbidden", { status: 403 });
  const biz = await businessByTwilioNumber(p.To);
  const said = p.SpeechResult?.trim();
  if (!biz || !said) return xml("<Say>Sorry, I didn't catch that. Goodbye.</Say><Hangup/>");
  try {
    const r = await handleInbound({ business: biz, channel: "voice", externalId: p.From, text: said });
    const lang = voiceLang(detectLanguage(r.reply ?? said));
    const reply = escapeXml(r.reply ?? "One moment, a team member will call you back.");
    if (r.handedOff) return xml(`<Say language="${lang}">${reply}</Say><Hangup/>`);
    return xml(
      `<Gather input="speech" action="/api/twilio/voice/gather" method="POST" speechTimeout="auto" language="${lang}">` +
        `<Say language="${lang}">${reply}</Say></Gather><Say language="${lang}">Goodbye.</Say>`,
    );
  } catch (e) {
    console.error("[voice]", e);
    return xml("<Say>Sorry, something went wrong. A team member will call you back.</Say><Hangup/>");
  }
}
