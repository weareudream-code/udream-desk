import type { SupabaseClient } from "@supabase/supabase-js";
import type { Store } from "./types";
import type { Appointment, Business, Conversation, Customer, Hold, Message } from "@/lib/types";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

export const toBusiness = (r: Row): Business => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  timezone: r.timezone,
  hours: r.hours ?? {},
  slotMinutes: r.slot_minutes,
  bays: r.bays,
  bookingWindowDays: r.booking_window_days,
  services: r.services ?? [],
  languages: r.languages ?? ["en"],
  greeting: r.greeting,
  extraInstructions: r.extra_instructions ?? "",
  toolCallCap: r.tool_call_cap,
  twilioNumber: r.twilio_number,
});

export const toAppointment = (r: Row): Appointment => ({
  id: r.id,
  businessId: r.business_id,
  customerId: r.customer_id,
  customerName: r.customer_name,
  phone: r.phone,
  date: r.date,
  time: r.time,
  service: r.service,
  source: r.source,
  status: r.status,
  confirmation: r.confirmation,
});

export const toConversation = (r: Row): Conversation => ({
  id: r.id,
  businessId: r.business_id,
  customerId: r.customer_id,
  channel: r.channel,
  status: r.status,
  language: r.language,
  summary: r.summary,
  aiPaused: r.ai_paused,
  turn: r.turn,
  externalId: r.external_id,
});

export const toMessage = (r: Row): Message => ({
  id: String(r.id),
  conversationId: r.conversation_id,
  role: r.role,
  content: r.content,
  toolName: r.tool_name,
  toolInput: r.tool_input,
  toolOutput: r.tool_output,
  toolOk: r.tool_ok,
  createdAt: r.created_at,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function must(res: { data: any; error: { message: string } | null }): any {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export class SupabaseStore implements Store {
  constructor(private db: SupabaseClient) {}

  async getBusiness(id: string) {
    const r = must(await this.db.from("businesses").select("*").eq("id", id).maybeSingle());
    return r ? toBusiness(r) : null;
  }
  async listAppointments(bid: string, date: string) {
    const rows = must(await this.db.from("appointments").select("*").eq("business_id", bid).eq("date", date).eq("status", "booked"));
    return (rows as Row[]).map(toAppointment);
  }
  async findAppointments(bid: string, q: { phone?: string; lastName?: string }) {
    let query = this.db.from("appointments").select("*").eq("business_id", bid).eq("status", "booked");
    if (q.phone) query = query.eq("phone", q.phone);
    else if (q.lastName) query = query.ilike("customer_name", `% ${q.lastName.replace(/[%_]/g, "")}`);
    return ((must(await query) as Row[]) ?? []).map(toAppointment);
  }
  async createAppointment(a: Omit<Appointment, "id">) {
    const r = must(
      await this.db
        .from("appointments")
        .insert({
          business_id: a.businessId,
          customer_id: a.customerId,
          customer_name: a.customerName,
          phone: a.phone,
          date: a.date,
          time: a.time,
          service: a.service,
          source: a.source,
          status: a.status,
          confirmation: a.confirmation,
        })
        .select()
        .single(),
    );
    return toAppointment(r);
  }
  async cancelAppointment(bid: string, confirmation: string) {
    const r = must(
      await this.db.from("appointments").update({ status: "cancelled" }).eq("business_id", bid).eq("confirmation", confirmation).select().maybeSingle(),
    );
    return r ? toAppointment(r) : null;
  }
  async createHold(h: Omit<Hold, "id">) {
    const r = must(
      await this.db
        .from("holds")
        .insert({
          business_id: h.businessId,
          conversation_id: h.conversationId,
          created_turn: h.createdTurn,
          created_at_ms: h.createdAt,
          customer_name: h.customerName,
          phone: h.phone,
          date: h.date,
          time: h.time,
          service: h.service,
        })
        .select()
        .single(),
    ) as Row;
    return { ...h, id: r.id };
  }
  async getHold(id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
    const r = must(await this.db.from("holds").select("*").eq("id", id).maybeSingle()) as Row | null;
    return r
      ? {
          id: r.id,
          businessId: r.business_id,
          conversationId: r.conversation_id,
          createdTurn: r.created_turn,
          createdAt: Number(r.created_at_ms),
          customerName: r.customer_name,
          phone: r.phone,
          date: r.date,
          time: r.time,
          service: r.service,
        }
      : null;
  }
  async deleteHold(id: string) {
    must(await this.db.from("holds").delete().eq("id", id));
  }
  async upsertCustomer(bid: string, c: { name?: string | null; phone?: string | null }): Promise<Customer> {
    const payload: Row = { business_id: bid, phone: c.phone ?? null };
    if (c.name) payload.name = c.name;
    const r = must(await this.db.from("customers").upsert(payload, { onConflict: "business_id,phone" }).select().single()) as Row;
    return { id: r.id, businessId: r.business_id, name: r.name, phone: r.phone };
  }
  async getConversation(id: string) {
    const r = must(await this.db.from("conversations").select("*").eq("id", id).maybeSingle());
    return r ? toConversation(r) : null;
  }
  async findOrCreateConversation(bid: string, channel: Conversation["channel"], externalId: string) {
    const existing = must(
      await this.db
        .from("conversations")
        .select("*")
        .eq("business_id", bid)
        .eq("channel", channel)
        .eq("external_id", externalId)
        .neq("status", "resolved")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    );
    if (existing) return toConversation(existing);
    const r = must(await this.db.from("conversations").insert({ business_id: bid, channel, external_id: externalId }).select().single());
    return toConversation(r);
  }
  async updateConversation(id: string, p: Partial<Conversation>) {
    const row: Row = {};
    if (p.customerId !== undefined) row.customer_id = p.customerId;
    if (p.status !== undefined) row.status = p.status;
    if (p.language !== undefined) row.language = p.language;
    if (p.summary !== undefined) row.summary = p.summary;
    if (p.aiPaused !== undefined) row.ai_paused = p.aiPaused;
    if (p.turn !== undefined) row.turn = p.turn;
    if (Object.keys(row).length) must(await this.db.from("conversations").update(row).eq("id", id));
  }
  async listMessages(cid: string, limit = 40) {
    const rows = must(await this.db.from("messages").select("*").eq("conversation_id", cid).order("id", { ascending: false }).limit(limit)) as Row[];
    return rows.reverse().map(toMessage);
  }
  async addMessage(m: Message) {
    must(
      await this.db.from("messages").insert({
        conversation_id: m.conversationId,
        role: m.role,
        content: m.content,
        tool_name: m.toolName ?? null,
        tool_input: m.toolInput ?? null,
        tool_output: m.toolOutput ?? null,
        tool_ok: m.toolOk ?? null,
      }),
    );
  }
}
