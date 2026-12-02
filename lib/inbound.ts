import { adminClient } from "@/lib/supabase/clients";
import { SupabaseStore, toBusiness } from "@/lib/store/supabase";
import { anthropicClient, runAgentTurn, type TurnResult } from "@/lib/agent/run";
import { MemoryStore } from "@/lib/store/memory";
import { DEMO_BUSINESS } from "@/lib/demo";
import type { Store } from "@/lib/store/types";
import type { Business, Channel } from "@/lib/types";

/** Demo mode: no Supabase configured, so serve the sample shop from memory. */
export function isDemoMode(): boolean {
  return !process.env.NEXT_PUBLIC_SUPABASE_URL;
}

const g = globalThis as unknown as { __demoStore?: MemoryStore };
function demoStore(): MemoryStore {
  return (g.__demoStore ??= new MemoryStore(DEMO_BUSINESS));
}

/** One entry point for every channel: web chat, SMS and voice all land here. */
export async function handleInbound(args: { business: Business; channel: Channel; externalId: string; text: string }): Promise<TurnResult & { conversationId: string }> {
  const store: Store = isDemoMode() ? demoStore() : new SupabaseStore(adminClient());
  const conv = await store.findOrCreateConversation(args.business.id, args.channel, args.externalId);
  if (args.channel !== "web" && !conv.customerId) {
    const phone = args.externalId.replace(/\D/g, "").slice(-10);
    if (phone.length === 10) {
      const c = await store.upsertCustomer(args.business.id, { phone });
      await store.updateConversation(conv.id, { customerId: c.id });
    }
  }
  const result = await runAgentTurn({ store, model: anthropicClient(), businessId: args.business.id, conversationId: conv.id, customerText: args.text });
  return { ...result, conversationId: conv.id };
}

export async function businessBySlug(slug: string): Promise<Business | null> {
  if (isDemoMode()) return slug === DEMO_BUSINESS.slug ? DEMO_BUSINESS : null;
  const { data } = await adminClient().from("businesses").select("*").eq("slug", slug).maybeSingle();
  return data ? toBusiness(data) : null;
}

export async function businessByTwilioNumber(to: string): Promise<Business | null> {
  if (isDemoMode()) return null;
  const { data } = await adminClient().from("businesses").select("*").eq("twilio_number", to).maybeSingle();
  return data ? toBusiness(data) : null;
}
