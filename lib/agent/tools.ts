import type Anthropic from "@anthropic-ai/sdk";
import type { Store } from "@/lib/store/types";
import type { Business, Conversation } from "@/lib/types";
import { daysBetween, label12, nowIn, parseDate, parseTime, slotsFor, toMinutes } from "@/lib/time";
import { normalizePhone } from "./safety";

export const HOLD_TTL_MS = 15 * 60 * 1000;

export interface ToolContext {
  store: Store;
  biz: Business;
  conv: Conversation;
  now: Date;
  /** Mutable per-turn state the run loop reads afterwards. */
  turn: { calls: number; handedOff: boolean; booked: string | null; handoffSummary: string | null };
}

export class ToolError extends Error {}

type Handler = (input: Record<string, unknown>, ctx: ToolContext) => Promise<unknown>;

interface ToolDef {
  spec: Anthropic.Tool;
  run: Handler;
}

const str = (v: unknown) => (v == null ? "" : String(v)).trim();

function findService(biz: Business, q: string) {
  const s = q.toLowerCase();
  if (!s) return null;
  return (
    biz.services.find((x) => x.name.toLowerCase() === s) ??
    biz.services.find((x) => x.name.toLowerCase().includes(s) || s.includes(x.name.toLowerCase())) ??
    biz.services.find((x) => x.name.toLowerCase().split(/\s+/).some((w) => w.length > 3 && s.includes(w))) ??
    null
  );
}

/** Validates a requested date against today, the booking window and opening hours. */
function checkDate(ctx: ToolContext, raw: unknown): string {
  const date = parseDate(str(raw));
  if (!date) throw new ToolError("Date must be YYYY-MM-DD.");
  const today = nowIn(ctx.biz.timezone, ctx.now).date;
  const diff = daysBetween(today, date);
  if (diff < 0) throw new ToolError("That date is in the past.");
  if (diff > ctx.biz.bookingWindowDays) throw new ToolError(`We book up to ${ctx.biz.bookingWindowDays} days ahead.`);
  return date;
}

async function openSlots(ctx: ToolContext, date: string): Promise<string[]> {
  const all = slotsFor(ctx.biz, date);
  const taken = await ctx.store.listAppointments(ctx.biz.id, date);
  const today = nowIn(ctx.biz.timezone, ctx.now);
  return all.filter((t) => {
    if (date === today.date && toMinutes(t) <= today.minutes + 30) return false; // no bookings within 30 min
    return taken.filter((a) => a.time === t).length < ctx.biz.bays;
  });
}

const TOOLS: Record<string, ToolDef> = {
  check_availability: {
    spec: {
      name: "check_availability",
      description: "Open appointment times for one date. Returns {date, open:[\"9:00 am\", ...]} or an error.",
      input_schema: { type: "object", properties: { date: { type: "string", description: "YYYY-MM-DD" } }, required: ["date"] },
    },
    run: async (i, ctx) => {
      const date = checkDate(ctx, i.date);
      const open = await openSlots(ctx, date);
      return { date, open: open.map(label12), closed: slotsFor(ctx.biz, date).length === 0 };
    },
  },

  get_price: {
    spec: {
      name: "get_price",
      description: "Starting price and typical duration of a service from the shop's price list. Errors if the shop doesn't offer it.",
      input_schema: { type: "object", properties: { service: { type: "string" } }, required: ["service"] },
    },
    run: async (i, ctx) => {
      const s = findService(ctx.biz, str(i.service));
      if (!s) throw new ToolError(`Not offered. Services: ${ctx.biz.services.map((x) => x.name).join(", ")}`);
      return { service: s.name, from_usd: s.fromUsd, minutes: s.minutes, note: s.note ?? "" };
    },
  },

  find_booking: {
    spec: {
      name: "find_booking",
      description: "Find a customer's upcoming bookings by phone number or last name. Returns {bookings:[...]}.",
      input_schema: { type: "object", properties: { phone: { type: "string" }, last_name: { type: "string" } } },
    },
    run: async (i, ctx) => {
      const phone = normalizePhone(str(i.phone)) ?? undefined;
      const lastName = str(i.last_name) || undefined;
      if (!phone && !lastName) throw new ToolError("Give a 10-digit phone number or a last name.");
      const found = await ctx.store.findAppointments(ctx.biz.id, { phone, lastName });
      const today = nowIn(ctx.biz.timezone, ctx.now).date;
      return {
        bookings: found
          .filter((a) => a.date >= today)
          .map((a) => ({ date: a.date, time: label12(a.time), service: a.service, confirmation: a.confirmation })),
      };
    },
  },

  hold_appointment: {
    spec: {
      name: "hold_appointment",
      description:
        "Step 1 of booking: hold a slot for 15 minutes while the customer confirms. Needs name, 10-digit phone, date (YYYY-MM-DD), time and service. Returns {hold_id, readback}. Read the details back and ask the customer to confirm.",
      input_schema: {
        type: "object",
        properties: {
          name: { type: "string" },
          phone: { type: "string" },
          date: { type: "string" },
          time: { type: "string", description: "e.g. 9:00 am or 14:00" },
          service: { type: "string" },
        },
        required: ["name", "phone", "date", "time", "service"],
      },
    },
    run: async (i, ctx) => {
      const name = str(i.name);
      if (name.length < 2) throw new ToolError("Need the customer's name.");
      const phone = normalizePhone(str(i.phone));
      if (!phone) throw new ToolError("Need a 10-digit phone number.");
      const date = checkDate(ctx, i.date);
      const time = parseTime(str(i.time));
      if (!time) throw new ToolError("Time not understood. Use e.g. 9:00 am.");
      const svc = findService(ctx.biz, str(i.service));
      if (!svc) throw new ToolError(`Not offered. Services: ${ctx.biz.services.map((x) => x.name).join(", ")}`);
      const open = await openSlots(ctx, date);
      if (!open.includes(time)) throw new ToolError(`${label12(time)} isn't open on ${date}. Open: ${open.map(label12).join(", ") || "none"}`);
      const hold = await ctx.store.createHold({
        businessId: ctx.biz.id,
        conversationId: ctx.conv.id,
        createdTurn: ctx.conv.turn,
        createdAt: ctx.now.getTime(),
        customerName: name,
        phone,
        date,
        time,
        service: svc.name,
      });
      return {
        hold_id: hold.id,
        readback: `${name}, ${phone.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3")}, ${svc.name} on ${date} at ${label12(time)}`,
        next: "Ask the customer to confirm. Call confirm_booking only after they reply yes.",
      };
    },
  },

  confirm_booking: {
    spec: {
      name: "confirm_booking",
      description: "Step 2 of booking: confirm a hold after the customer said yes in their latest message. Returns {booked, confirmation}.",
      input_schema: { type: "object", properties: { hold_id: { type: "string" } }, required: ["hold_id"] },
    },
    run: async (i, ctx) => {
      const hold = await ctx.store.getHold(str(i.hold_id));
      if (!hold || hold.conversationId !== ctx.conv.id) throw new ToolError("Unknown hold_id. Place a new hold.");
      // Guardrail: a hold placed in this same turn can't be confirmed; the customer hasn't answered yet.
      if (hold.createdTurn >= ctx.conv.turn) throw new ToolError("The customer hasn't confirmed yet. Read the details back and wait for their reply.");
      if (ctx.now.getTime() - hold.createdAt > HOLD_TTL_MS) {
        await ctx.store.deleteHold(hold.id);
        throw new ToolError("Hold expired. Check availability again.");
      }
      const stillOpen = (await openSlots(ctx, hold.date)).includes(hold.time);
      if (!stillOpen) throw new ToolError("That slot was just taken. Offer another time.");
      const customer = await ctx.store.upsertCustomer(ctx.biz.id, { name: hold.customerName, phone: hold.phone });
      const confirmation = `${ctx.biz.slug.slice(0, 3).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      await ctx.store.createAppointment({
        businessId: ctx.biz.id,
        customerId: customer.id,
        customerName: hold.customerName,
        phone: hold.phone,
        date: hold.date,
        time: hold.time,
        service: hold.service,
        source: "ai",
        status: "booked",
        confirmation,
      });
      await ctx.store.deleteHold(hold.id);
      await ctx.store.updateConversation(ctx.conv.id, { customerId: customer.id, status: "booked" });
      ctx.turn.booked = confirmation;
      return { booked: true, confirmation, date: hold.date, time: label12(hold.time), service: hold.service };
    },
  },

  cancel_booking: {
    spec: {
      name: "cancel_booking",
      description: "Cancel a booking. Needs the confirmation code and the phone number on the booking.",
      input_schema: { type: "object", properties: { confirmation: { type: "string" }, phone: { type: "string" } }, required: ["confirmation", "phone"] },
    },
    run: async (i, ctx) => {
      const phone = normalizePhone(str(i.phone));
      const code = str(i.confirmation).toUpperCase();
      const found = phone ? await ctx.store.findAppointments(ctx.biz.id, { phone }) : [];
      if (!found.some((a) => a.confirmation === code)) throw new ToolError("No booking matches that code and phone number.");
      await ctx.store.cancelAppointment(ctx.biz.id, code);
      return { cancelled: true, confirmation: code };
    },
  },

  handoff_to_human: {
    spec: {
      name: "handoff_to_human",
      description: "Alert a staff member to call the customer back. Use for safety issues, disputes, complaints or anything off the services list.",
      input_schema: {
        type: "object",
        properties: { reason: { type: "string" }, summary: { type: "string", description: "One line for staff" } },
        required: ["reason", "summary"],
      },
    },
    run: async (i, ctx) => {
      const summary = str(i.summary) || str(i.reason);
      ctx.turn.handedOff = true;
      ctx.turn.handoffSummary = summary;
      await ctx.store.updateConversation(ctx.conv.id, { status: "handed_off", summary });
      return { queued: true, callback: "A team member will call back within 15 minutes during open hours." };
    },
  },
};

export const toolSpecs: Anthropic.Tool[] = Object.values(TOOLS).map((t) => t.spec);

export interface ToolResult {
  ok: boolean;
  output: unknown;
}

/** Runs one tool call with the per-turn cap applied. Never throws. */
export async function executeTool(name: string, input: unknown, ctx: ToolContext): Promise<ToolResult> {
  ctx.turn.calls++;
  if (ctx.turn.calls > ctx.biz.toolCallCap) {
    return { ok: false, output: { error: `Tool limit of ${ctx.biz.toolCallCap} reached for this reply. Answer with what you have, or hand off.` } };
  }
  const tool = TOOLS[name];
  if (!tool) return { ok: false, output: { error: `Unknown tool ${name}` } };
  try {
    const out = await tool.run((input ?? {}) as Record<string, unknown>, ctx);
    return { ok: true, output: out };
  } catch (e) {
    const msg = e instanceof ToolError ? e.message : "Internal error. Apologise and hand off to a person.";
    if (!(e instanceof ToolError)) console.error(`[tool ${name}]`, e);
    return { ok: false, output: { error: msg } };
  }
}
