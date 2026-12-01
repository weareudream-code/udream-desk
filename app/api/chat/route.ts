import { NextResponse } from "next/server";
import { z } from "zod";
import { businessBySlug, handleInbound } from "@/lib/inbound";
import { allow } from "@/lib/ratelimit";

const Body = z.object({
  business: z.string().min(3).max(60),
  sessionId: z.string().min(8).max(80),
  message: z.string().min(1).max(2000),
});

/** Public web-chat endpoint used by the embeddable widget at /w/[slug]. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!allow(`chat:${ip}`, 20) || !allow(`chat:s:${parsed.data.sessionId}`, 12)) {
    return NextResponse.json({ error: "Too many messages. Try again in a minute." }, { status: 429 });
  }
  const biz = await businessBySlug(parsed.data.business);
  if (!biz) return NextResponse.json({ error: "Unknown business" }, { status: 404 });
  try {
    const r = await handleInbound({ business: biz, channel: "web", externalId: parsed.data.sessionId, text: parsed.data.message });
    return NextResponse.json({ reply: r.reply, booked: r.booked, handedOff: r.handedOff });
  } catch (e) {
    console.error("[chat]", e);
    return NextResponse.json({ error: "The receptionist is unavailable right now." }, { status: 502 });
  }
}
