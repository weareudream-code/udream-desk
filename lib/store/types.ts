import type { Appointment, Business, Conversation, Customer, Hold, Message } from "@/lib/types";

/**
 * Everything the agent needs from storage. The Supabase store is used in
 * production; the memory store backs unit tests and the eval suite, so the
 * agent's behaviour is tested without a database.
 */
export interface Store {
  getBusiness(id: string): Promise<Business | null>;

  listAppointments(businessId: string, date: string): Promise<Appointment[]>;
  findAppointments(businessId: string, q: { phone?: string; lastName?: string }): Promise<Appointment[]>;
  createAppointment(a: Omit<Appointment, "id">): Promise<Appointment>;
  cancelAppointment(businessId: string, confirmation: string): Promise<Appointment | null>;

  createHold(h: Omit<Hold, "id">): Promise<Hold>;
  getHold(id: string): Promise<Hold | null>;
  deleteHold(id: string): Promise<void>;

  upsertCustomer(businessId: string, c: { name?: string | null; phone?: string | null }): Promise<Customer>;

  getConversation(id: string): Promise<Conversation | null>;
  findOrCreateConversation(businessId: string, channel: Conversation["channel"], externalId: string): Promise<Conversation>;
  updateConversation(id: string, patch: Partial<Omit<Conversation, "id" | "businessId">>): Promise<void>;
  listMessages(conversationId: string, limit?: number): Promise<Message[]>;
  addMessage(m: Message): Promise<void>;
}
