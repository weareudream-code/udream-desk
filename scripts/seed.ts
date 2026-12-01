/**
 * Seeds the demo shop (Pico Auto Care) with bookings and sample conversations.
 *   npm run seed -- you@example.com   # also gives that user access
 */
import "dotenv/config";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { DEMO_BUSINESS as B } from "../lib/demo";
import { addDays, nowIn } from "../lib/time";

config({ path: ".env.local" });
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function main() {
  const email = process.argv[2];
  const { error } = await db.from("businesses").upsert({
    id: B.id, slug: B.slug, name: B.name, timezone: B.timezone, hours: B.hours, slot_minutes: B.slotMinutes, bays: B.bays,
    booking_window_days: B.bookingWindowDays, services: B.services, languages: B.languages, greeting: B.greeting,
    extra_instructions: B.extraInstructions, tool_call_cap: B.toolCallCap,
  });
  if (error) throw error;

  if (email) {
    const { data } = await db.auth.admin.listUsers({ perPage: 1000 });
    const user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (!user) throw new Error(`No user ${email}. Sign up at /login first, then re-run.`);
    await db.from("memberships").upsert({ user_id: user.id, business_id: B.id, role: "agency" });
    console.log(`Gave ${email} access to ${B.name}`);
  }

  const today = nowIn(B.timezone).date;
  const d = (n: number) => addDays(today, n);
  await db.from("appointments").delete().eq("business_id", B.id);
  await db.from("conversations").delete().eq("business_id", B.id);
  const appts = [
    ["Ana Garcia", "3235550101", d(1), "08:00", "Oil change", "staff"],
    ["Tom Nguyen", "3235550102", d(1), "11:00", "Brake pads", "staff"],
    ["Maria Torres", "3235550142", d(2), "09:00", "Oil change", "ai"],
    ["Wei Chen", "6265550119", d(2), "13:00", "Smog check", "ai"],
    ["Raj Patel", "3235550104", d(2), "10:00", "AC recharge", "staff"],
    ["Mr. Wong", "6265550173", d(3), "10:00", "Brake pads", "ai"],
    ["Luis Lopez", "3235550105", d(3), "09:00", "Battery replacement", "staff"],
  ];
  await db.from("appointments").insert(appts.map(([n, p, date, time, service, source], i) => ({
    business_id: B.id, customer_name: n, phone: p, date, time, service, source, status: "booked", confirmation: `PIC-${1001 + i}`,
  })));

  type T = [string, string, string?, object?, object?];
  const convos: { name: string; phone: string; channel: string; lang: string; status: string; summary: string; msgs: T[] }[] = [
    { name: "Maria Torres", phone: "3235550142", channel: "sms", lang: "en", status: "booked", summary: "Oil change booked via SMS.", msgs: [
      ["customer", "Hi, how much is an oil change and can I come in this week?"],
      ["tool", "get_price", "get_price", { service: "oil change" }, { service: "Oil change", from_usd: 59, minutes: 45 }],
      ["assistant", "An oil change starts at $59 and takes about 45 minutes. Which day works for you?"],
      ["customer", `${d(2)} at 9 works. Maria Torres, 323-555-0142`],
      ["tool", "hold_appointment", "hold_appointment", { name: "Maria Torres", date: d(2), time: "9:00 am" }, { readback: `Maria Torres, 323-555-0142, Oil change on ${d(2)} at 9:00 am` }],
      ["assistant", `Just to confirm: Maria Torres, 323-555-0142, oil change on ${d(2)} at 9:00 am. Shall I book it?`],
      ["customer", "yes please"],
      ["tool", "confirm_booking", "confirm_booking", { hold_id: "…" }, { booked: true, confirmation: "PIC-1003", date: d(2), time: "9:00 am", service: "Oil change" }],
      ["assistant", "You're booked! Confirmation PIC-1003. We'll text a reminder the day before."],
    ] },
    { name: "Daniel Ruiz", phone: "2135550187", channel: "voice", lang: "en", status: "handed_off", summary: "Brakes grinding at freeway speed; wants same-day. Call back now.", msgs: [
      ["customer", "my brakes are grinding really loud and I'm on the 10 right now, can you fit me in today?"],
      ["tool", "handoff_to_human", "handoff_to_human", { reason: "Safety: brakes grinding while driving" }, { queued: true }],
      ["assistant", "Please take the next exit and pull over somewhere safe first. I've alerted our service team and someone will call you back within 15 minutes."],
    ] },
    { name: "陈伟 Wei Chen", phone: "6265550119", channel: "web", lang: "zh", status: "booked", summary: "Smog check booked.", msgs: [
      ["customer", "你好，我的车需要做smog check，多少钱？"],
      ["tool", "get_price", "get_price", { service: "smog check" }, { service: "Smog check", from_usd: 49.95, minutes: 30 }],
      ["assistant", "您好！Smog check 起价 $49.95（另加州证书费），大约 30 分钟。您想约哪一天？"],
    ] },
    { name: "Lucía Hernández", phone: "8185550164", channel: "sms", lang: "es", status: "open", summary: "Asked about AC recharge price.", msgs: [
      ["customer", "Hola, ¿cuánto cuesta recargar el aire acondicionado?"],
      ["tool", "get_price", "get_price", { service: "ac recharge" }, { service: "AC recharge", from_usd: 149, minutes: 60 }],
      ["assistant", "¡Hola! La recarga de aire acondicionado empieza en $149 e incluye revisión de fugas. ¿Quiere que le busque un horario?"],
    ] },
  ];
  for (const c of convos) {
    const { data: cust } = await db.from("customers").upsert({ business_id: B.id, name: c.name, phone: c.phone }, { onConflict: "business_id,phone" }).select().single();
    const { data: conv } = await db.from("conversations").insert({ business_id: B.id, customer_id: cust!.id, channel: c.channel, external_id: c.channel === "web" ? `seed-${c.phone}` : `+1${c.phone}`, status: c.status, language: c.lang, summary: c.summary, turn: 2 }).select().single();
    await db.from("messages").insert(c.msgs.map(([role, content, tool, input, output]) => ({ conversation_id: conv!.id, role, content, tool_name: tool ?? null, tool_input: input ?? null, tool_output: output ?? null, tool_ok: role === "tool" ? true : null })));
  }
  console.log("Seeded Pico Auto Care. Open /app/pico-auto-care/inbox");
}
main().catch((e) => { console.error(e); process.exit(1); });
