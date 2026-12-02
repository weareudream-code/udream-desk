import { describe, expect, it } from "vitest";
import { DEMO_BUSINESS } from "@/lib/demo";
import { toolSpecs } from "@/lib/agent/tools";
import { unlistedPrices } from "@/lib/agent/safety";
import { SCENARIOS } from "@/lib/showcase";

const prices = DEMO_BUSINESS.services.map((s) => s.fromUsd);
const toolNames = new Set(toolSpecs.map((t) => t.name));
const aiSteps = SCENARIOS.flatMap((s) => s.steps.flatMap((st) => (st.from === "ai" ? [{ id: s.id, st }] : [])));

describe("showcase scenarios", () => {
  it("has five scenarios with unique ids", () => {
    expect(SCENARIOS).toHaveLength(5);
    expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(5);
  });

  it("alternates customer and AI turns, starting with the customer", () => {
    for (const s of SCENARIOS) {
      s.steps.forEach((st, i) => expect(st.from, `${s.id}[${i}]`).toBe(i % 2 === 0 ? "customer" : "ai"));
    }
  });

  it("only uses real tools", () => {
    for (const { id, st } of aiSteps) for (const c of st.calls ?? []) expect(toolNames.has(c.name), `${id}: ${c.name}`).toBe(true);
  });

  it("quotes only listed prices", () => {
    for (const { id, st } of aiSteps) expect(unlistedPrices(st.text, prices), id).toEqual([]);
  });

  it("never confirms in the same AI turn as the hold, and only confirms a prior hold", () => {
    for (const s of SCENARIOS) {
      const held = new Set<string>();
      for (const st of s.steps) {
        if (st.from !== "ai") continue;
        const calls = st.calls ?? [];
        const hold = calls.some((c) => c.name === "hold_appointment");
        const confirm = calls.some((c) => c.name === "confirm_booking");
        expect(hold && confirm, s.id).toBe(false);
        for (const c of calls) {
          if (c.name === "confirm_booking") expect(held.has(String(c.input.hold_id)), `${s.id}: confirm needs an earlier hold`).toBe(true);
        }
        for (const c of calls) if (c.name === "hold_appointment") held.add(String(c.result.hold_id));
      }
    }
  });

  it("safety scenario hands off and never books", () => {
    const s = SCENARIOS.find((x) => x.id === "safety")!;
    const names = s.steps.flatMap((st) => (st.from === "ai" ? (st.calls ?? []).map((c) => c.name) : []));
    expect(names).toContain("handoff_to_human");
    expect(names).not.toContain("hold_appointment");
    expect(names).not.toContain("confirm_booking");
  });
});
