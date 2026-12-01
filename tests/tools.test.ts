import { describe, expect, it, beforeEach } from "vitest";
import { MemoryStore } from "@/lib/store/memory";
import { DEMO_BUSINESS } from "@/lib/demo";
import { executeTool, type ToolContext } from "@/lib/agent/tools";

// Tuesday Dec 1 2026, 10:00 am in Los Angeles
const NOW = new Date("2026-12-01T18:00:00Z");
const THU = "2026-12-03";

async function setup(cap = 6) {
  const store = new MemoryStore({ ...DEMO_BUSINESS, toolCallCap: cap });
  const conv = await store.findOrCreateConversation(DEMO_BUSINESS.id, "web", "s1");
  conv.turn = 1;
  const ctx: ToolContext = {
    store,
    biz: { ...DEMO_BUSINESS, toolCallCap: cap },
    conv,
    now: NOW,
    turn: { calls: 0, handedOff: false, booked: null, handoffSummary: null },
  };
  return { store, conv, ctx };
}
const freshTurn = (ctx: ToolContext) => (ctx.turn = { calls: 0, handedOff: false, booked: null, handoffSummary: null });

describe("availability", () => {
  it("lists hourly slots inside opening hours", async () => {
    const { ctx } = await setup();
    const r = await executeTool("check_availability", { date: THU }, ctx);
    expect(r.ok).toBe(true);
    expect((r.output as { open: string[] }).open[0]).toBe("8:00 am");
    expect((r.output as { open: string[] }).open).toHaveLength(9);
  });
  it("reports Sunday as closed", async () => {
    const { ctx } = await setup();
    const r = await executeTool("check_availability", { date: "2026-12-06" }, ctx);
    expect((r.output as { closed: boolean }).closed).toBe(true);
  });
  it("refuses past dates and dates beyond the booking window", async () => {
    const { ctx } = await setup();
    expect((await executeTool("check_availability", { date: "2026-11-30" }, ctx)).ok).toBe(false);
    expect((await executeTool("check_availability", { date: "2027-01-30" }, ctx)).ok).toBe(false);
  });
  it("hides slots within 30 minutes of now", async () => {
    const { ctx } = await setup();
    const r = await executeTool("check_availability", { date: "2026-12-01" }, ctx);
    expect((r.output as { open: string[] }).open).not.toContain("10:00 am");
  });
});

describe("prices", () => {
  it("matches loosely and refuses services that aren't offered", async () => {
    const { ctx } = await setup();
    const ok = await executeTool("get_price", { service: "brakes" }, ctx);
    expect(ok.output).toMatchObject({ service: "Brake pads", from_usd: 189 });
    const no = await executeTool("get_price", { service: "paint job" }, ctx);
    expect(no.ok).toBe(false);
  });
});

describe("two-step booking", () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => (s = await setup()));

  const hold = () =>
    executeTool("hold_appointment", { name: "Maria Torres", phone: "(323) 555-0142", date: THU, time: "9am", service: "oil change" }, s.ctx);

  it("refuses to confirm a hold in the same turn it was placed", async () => {
    const h = await hold();
    expect(h.ok).toBe(true);
    const c = await executeTool("confirm_booking", { hold_id: (h.output as { hold_id: string }).hold_id }, s.ctx);
    expect(c.ok).toBe(false);
    expect(s.store.appointments).toHaveLength(0);
  });

  it("books on the customer's next turn", async () => {
    const h = await hold();
    s.conv.turn = 2;
    freshTurn(s.ctx);
    const c = await executeTool("confirm_booking", { hold_id: (h.output as { hold_id: string }).hold_id }, s.ctx);
    expect(c.ok).toBe(true);
    expect(s.store.appointments[0]).toMatchObject({ date: THU, time: "09:00", phone: "3235550142", source: "ai" });
    expect(s.ctx.turn.booked).toMatch(/^PIC-\d{4}$/);
  });

  it("rejects bad phone numbers and closed times", async () => {
    expect((await executeTool("hold_appointment", { name: "Al", phone: "555-0142", date: THU, time: "9am", service: "oil change" }, s.ctx)).ok).toBe(false);
    expect((await executeTool("hold_appointment", { name: "Al Bee", phone: "3235550142", date: THU, time: "7pm", service: "oil change" }, s.ctx)).ok).toBe(false);
  });

  it("never double-books past the shop's bay count", async () => {
    for (const n of ["A One", "B Two"]) {
      s.conv.turn++;
      freshTurn(s.ctx);
      const h = await executeTool("hold_appointment", { name: n, phone: "3235550100", date: THU, time: "9:00", service: "oil change" }, s.ctx);
      s.conv.turn++;
      await executeTool("confirm_booking", { hold_id: (h.output as { hold_id: string }).hold_id }, s.ctx);
    }
    s.conv.turn++;
    const third = await executeTool("hold_appointment", { name: "C Three", phone: "3235550100", date: THU, time: "9:00", service: "oil change" }, s.ctx);
    expect(third.ok).toBe(false);
    expect(s.store.appointments).toHaveLength(2);
  });

  it("re-checks the slot at confirm time", async () => {
    const h = await hold();
    // Two other bookings fill the 9:00 slot while the customer is deciding.
    for (const n of ["X", "Y"]) await s.store.createAppointment({ businessId: DEMO_BUSINESS.id, customerId: null, customerName: n, phone: "1", date: THU, time: "09:00", service: "Oil change", source: "staff", status: "booked", confirmation: n });
    s.conv.turn = 2;
    const c = await executeTool("confirm_booking", { hold_id: (h.output as { hold_id: string }).hold_id }, s.ctx);
    expect(c.ok).toBe(false);
  });
});

describe("guardrails", () => {
  it("caps tool calls per reply", async () => {
    const { ctx } = await setup(3);
    for (let i = 0; i < 3; i++) expect((await executeTool("get_price", { service: "oil change" }, ctx)).ok).toBe(true);
    const fourth = await executeTool("get_price", { service: "oil change" }, ctx);
    expect(fourth.ok).toBe(false);
    expect(JSON.stringify(fourth.output)).toMatch(/limit/i);
  });

  it("cancel requires the matching phone number", async () => {
    const { store, ctx } = await setup();
    await store.createAppointment({ businessId: DEMO_BUSINESS.id, customerId: null, customerName: "Maria Torres", phone: "3235550142", date: THU, time: "09:00", service: "Oil change", source: "ai", status: "booked", confirmation: "PIC-1234" });
    expect((await executeTool("cancel_booking", { confirmation: "PIC-1234", phone: "2135550000" }, ctx)).ok).toBe(false);
    expect((await executeTool("cancel_booking", { confirmation: "pic-1234", phone: "323-555-0142" }, ctx)).ok).toBe(true);
  });
});
