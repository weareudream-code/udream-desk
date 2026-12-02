import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { businessBySlug, businessByTwilioNumber, isDemoMode } from "@/lib/inbound";
import { DEMO_BUSINESS } from "@/lib/demo";

describe("demo mode (no Supabase env)", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is on when NEXT_PUBLIC_SUPABASE_URL is unset", () => {
    expect(isDemoMode()).toBe(true);
  });

  it("is off when NEXT_PUBLIC_SUPABASE_URL is set", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    expect(isDemoMode()).toBe(false);
  });

  it("businessBySlug returns the demo shop for its slug only", async () => {
    expect(await businessBySlug("pico-auto-care")).toEqual(DEMO_BUSINESS);
    expect(await businessBySlug("other")).toBeNull();
  });

  it("businessByTwilioNumber returns null", async () => {
    expect(await businessByTwilioNumber("+15555550100")).toBeNull();
  });
});
