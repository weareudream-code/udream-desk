import { notFound, redirect } from "next/navigation";
import { userClient } from "@/lib/supabase/clients";
import { toBusiness } from "@/lib/store/supabase";

export async function currentUser() {
  const sb = await userClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) redirect("/login");
  return { sb, user: data.user };
}

/** Loads a business the signed-in user is a member of (RLS enforces it). */
export async function requireBusiness(slug: string) {
  const { sb, user } = await currentUser();
  const { data } = await sb.from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (!data) notFound();
  const { data: all } = await sb.from("businesses").select("slug,name").order("name");
  return { sb, user, biz: toBusiness(data), all: (all ?? []) as { slug: string; name: string }[] };
}

export const STATUS_LABEL: Record<string, string> = { open: "Open", booked: "Booked", handed_off: "Needs you", resolved: "Resolved" };
export const STATUS_TONE: Record<string, string> = { booked: "grn", handed_off: "red", open: "amb" };
export const CHANNEL_LABEL: Record<string, string> = { web: "Web chat", sms: "SMS", voice: "Phone" };
export const LANG_LABEL: Record<string, string> = { en: "EN", es: "ES", zh: "中文", yue: "粵語" };
const COLORS = ["#7c3aed", "#0891b2", "#16a34a", "#d97706", "#be123c", "#2563eb", "#9333ea", "#0d9488"];
export const colorFor = (s: string) => COLORS[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
export const initials = (name: string | null | undefined, fallback = "?") =>
  (name ?? "").trim() ? (/[㐀-鿿]/.test(name!) ? [...name!.trim()][0] : name!.trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()) : fallback;

export function ago(iso: string, tz: string) {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 20) return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz });
}
