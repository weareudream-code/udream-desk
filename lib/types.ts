export type Channel = "web" | "sms" | "voice";
export type ConversationStatus = "open" | "booked" | "handed_off" | "resolved";

export interface Service {
  name: string;
  fromUsd: number;
  minutes: number;
  note?: string;
}

/** Opening hours per weekday, 24h "HH:MM". Missing day = closed. */
export type WeeklyHours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", [string, string]>>;

export interface Business {
  id: string;
  slug: string;
  name: string;
  timezone: string; // IANA, e.g. America/Los_Angeles
  hours: WeeklyHours;
  slotMinutes: number; // length of a bookable slot
  bays: number; // how many bookings can share one slot
  bookingWindowDays: number;
  services: Service[];
  languages: string[];
  greeting: string;
  extraInstructions: string;
  toolCallCap: number;
  twilioNumber?: string | null;
}

export interface Customer {
  id: string;
  businessId: string;
  name: string | null;
  phone: string | null; // E.164-ish digits, 10 for US
}

export interface Appointment {
  id: string;
  businessId: string;
  customerId: string | null;
  customerName: string;
  phone: string;
  date: string; // YYYY-MM-DD in business timezone
  time: string; // HH:MM in business timezone
  service: string;
  source: "ai" | "staff";
  status: "booked" | "cancelled";
  confirmation: string;
}

export interface Hold {
  id: string;
  businessId: string;
  conversationId: string;
  createdTurn: number;
  createdAt: number;
  customerName: string;
  phone: string;
  date: string;
  time: string;
  service: string;
}

export interface Conversation {
  id: string;
  businessId: string;
  customerId: string | null;
  channel: Channel;
  status: ConversationStatus;
  language: string | null;
  summary: string | null;
  aiPaused: boolean;
  turn: number;
  externalId: string | null; // phone number or web session id
}

export type MessageRole = "customer" | "assistant" | "staff" | "tool" | "system";

export interface Message {
  id?: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  toolName?: string | null;
  toolInput?: unknown;
  toolOutput?: unknown;
  toolOk?: boolean | null;
  createdAt?: string;
}
