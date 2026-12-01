import type { Store } from "./types";
import type { Appointment, Business, Conversation, Customer, Hold, Message } from "@/lib/types";

let seq = 0;
const id = (p: string) => `${p}_${++seq}`;

/** In-memory Store for tests and evals. Not for production. */
export class MemoryStore implements Store {
  businesses = new Map<string, Business>();
  appointments: Appointment[] = [];
  holds = new Map<string, Hold>();
  customers: Customer[] = [];
  conversations = new Map<string, Conversation>();
  messages: Message[] = [];

  constructor(biz?: Business, appts: Omit<Appointment, "id">[] = []) {
    if (biz) this.businesses.set(biz.id, biz);
    for (const a of appts) this.appointments.push({ ...a, id: id("appt") });
  }

  async getBusiness(bid: string) {
    return this.businesses.get(bid) ?? null;
  }
  async listAppointments(bid: string, date: string) {
    return this.appointments.filter((a) => a.businessId === bid && a.date === date && a.status === "booked");
  }
  async findAppointments(bid: string, q: { phone?: string; lastName?: string }) {
    return this.appointments.filter(
      (a) =>
        a.businessId === bid &&
        a.status === "booked" &&
        ((q.phone && a.phone === q.phone) ||
          (q.lastName && a.customerName.toLowerCase().split(/\s+/).pop() === q.lastName.toLowerCase())),
    );
  }
  async createAppointment(a: Omit<Appointment, "id">) {
    const row = { ...a, id: id("appt") };
    this.appointments.push(row);
    return row;
  }
  async cancelAppointment(bid: string, confirmation: string) {
    const a = this.appointments.find((x) => x.businessId === bid && x.confirmation === confirmation && x.status === "booked");
    if (!a) return null;
    a.status = "cancelled";
    return a;
  }
  async createHold(h: Omit<Hold, "id">) {
    const row = { ...h, id: id("hold") };
    this.holds.set(row.id, row);
    return row;
  }
  async getHold(hid: string) {
    return this.holds.get(hid) ?? null;
  }
  async deleteHold(hid: string) {
    this.holds.delete(hid);
  }
  async upsertCustomer(bid: string, c: { name?: string | null; phone?: string | null }) {
    let row = this.customers.find((x) => x.businessId === bid && c.phone && x.phone === c.phone);
    if (!row) {
      row = { id: id("cust"), businessId: bid, name: c.name ?? null, phone: c.phone ?? null };
      this.customers.push(row);
    } else if (c.name) row.name = c.name;
    return row;
  }
  async getConversation(cid: string) {
    return this.conversations.get(cid) ?? null;
  }
  async findOrCreateConversation(bid: string, channel: Conversation["channel"], externalId: string) {
    for (const c of this.conversations.values())
      if (c.businessId === bid && c.channel === channel && c.externalId === externalId && c.status !== "resolved") return c;
    const c: Conversation = {
      id: id("conv"),
      businessId: bid,
      customerId: null,
      channel,
      status: "open",
      language: null,
      summary: null,
      aiPaused: false,
      turn: 0,
      externalId,
    };
    this.conversations.set(c.id, c);
    return c;
  }
  async updateConversation(cid: string, patch: Partial<Conversation>) {
    const c = this.conversations.get(cid);
    if (c) Object.assign(c, patch);
  }
  async listMessages(cid: string, limit = 40) {
    return this.messages.filter((m) => m.conversationId === cid).slice(-limit);
  }
  async addMessage(m: Message) {
    this.messages.push({ ...m, id: id("msg"), createdAt: new Date().toISOString() });
  }
}
