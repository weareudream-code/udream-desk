"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import twilio from "twilio";
import { currentUser, requireBusiness } from "@/lib/console";
import { DEMO_BUSINESS } from "@/lib/demo";

export async function createBusiness(form: FormData) {
  const { sb } = await currentUser();
  const name = String(form.get("name") ?? "").trim();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "business";
  const { data: id, error } = await sb.rpc("create_business", { p_slug: slug, p_name: name });
  if (error) throw new Error(error.message);
  // Start from sensible defaults so the receptionist works on day one.
  await sb
    .from("businesses")
    .update({
      hours: DEMO_BUSINESS.hours,
      services: [],
      languages: ["en", "es"],
      greeting: `Hi, thanks for contacting ${name}! How can I help?`,
    })
    .eq("id", id);
  redirect(`/app/${slug}/agent`);
}

const Settings = z.object({
  name: z.string().min(2).max(80),
  greeting: z.string().min(2).max(400),
  extra: z.string().max(2000),
  cap: z.coerce.number().int().min(2).max(12),
  bays: z.coerce.number().int().min(1).max(50),
  slot: z.coerce.number().int().min(15).max(240),
  window: z.coerce.number().int().min(1).max(90),
  twilio: z.string().max(20),
});

export async function saveSettings(slug: string, form: FormData) {
  const { sb, biz } = await requireBusiness(slug);
  const s = Settings.parse(Object.fromEntries(form));
  const services = [] as { name: string; fromUsd: number; minutes: number; note: string }[];
  const names = form.getAll("svc_name").map(String);
  names.forEach((n, i) => {
    const price = Number(form.getAll("svc_price")[i]);
    if (n.trim() && price > 0)
      services.push({ name: n.trim(), fromUsd: price, minutes: Number(form.getAll("svc_min")[i]) || 60, note: String(form.getAll("svc_note")[i] ?? "").trim() });
  });
  const languages = ["en", "es", "zh", "yue"].filter((l) => form.get(`lang_${l}`));
  const { error } = await sb
    .from("businesses")
    .update({
      name: s.name,
      greeting: s.greeting,
      extra_instructions: s.extra,
      tool_call_cap: s.cap,
      bays: s.bays,
      slot_minutes: s.slot,
      booking_window_days: s.window,
      twilio_number: s.twilio.trim() || null,
      services,
      languages: languages.length ? languages : ["en"],
    })
    .eq("id", biz.id);
  if (error) throw new Error(error.message);
  revalidatePath(`/app/${slug}`, "layout");
}

export async function setAiPaused(slug: string, conversationId: string, paused: boolean) {
  const { sb } = await requireBusiness(slug);
  await sb.from("conversations").update({ ai_paused: paused }).eq("id", conversationId);
  revalidatePath(`/app/${slug}/inbox`);
}

export async function resolveConversation(slug: string, conversationId: string) {
  const { sb } = await requireBusiness(slug);
  await sb.from("conversations").update({ status: "resolved" }).eq("id", conversationId);
  revalidatePath(`/app/${slug}/inbox`);
}

/** Staff reply from the console. For SMS conversations it is also texted to the customer. */
export async function staffReply(slug: string, conversationId: string, form: FormData) {
  const { sb, biz } = await requireBusiness(slug);
  const text = String(form.get("text") ?? "").trim().slice(0, 1600);
  if (!text) return;
  const { data: conv } = await sb.from("conversations").select("*").eq("id", conversationId).single();
  if (!conv) return;
  if (conv.channel === "sms" && biz.twilioNumber && process.env.TWILIO_ACCOUNT_SID) {
    await twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN).messages.create({ from: biz.twilioNumber, to: conv.external_id, body: text });
  }
  await sb.from("messages").insert({ conversation_id: conversationId, role: "staff", content: text });
  await sb.from("conversations").update({ ai_paused: true }).eq("id", conversationId);
  revalidatePath(`/app/${slug}/inbox`);
}

export async function signOut() {
  const { sb } = await currentUser();
  await sb.auth.signOut();
  redirect("/login");
}
