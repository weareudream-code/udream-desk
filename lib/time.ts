import type { Business, WeeklyHours } from "@/lib/types";

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** Today's date (YYYY-MM-DD) and minutes-since-midnight in a timezone. */
export function nowIn(timezone: string, now = new Date()): { date: string; minutes: number; weekday: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const hour = Number(get("hour")) % 24;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + Number(get("minute")),
    weekday: get("weekday"),
  };
}

export function weekdayKey(date: string): (typeof DAY_KEYS)[number] {
  const [y, m, d] = date.split("-").map(Number);
  return DAY_KEYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const toT = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toT(b) - toT(a)) / 86400000);
}

export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};
export const fromMinutes = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** "9:00 am" style label for customers. */
export function label12(hhmm: string): string {
  const n = toMinutes(hhmm);
  const h = Math.floor(n / 60);
  const m = n % 60;
  const ap = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ap}`;
}

/** Accepts "9", "9am", "2:30 pm", "14:00", "09:00" and returns "HH:MM" (24h) or null. */
export function parseTime(input: string): string | null {
  const s = String(input || "").trim().toLowerCase().replace(/\s+/g, "").replace(/\./g, "");
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? 0);
  if (min > 59 || h > 23) return null;
  if (m[3] === "pm" && h < 12) h += 12;
  if (m[3] === "am" && h === 12) h = 0;
  // Bare "1".."6" with no am/pm means afternoon for a daytime shop.
  if (!m[3] && h >= 1 && h <= 6) h += 12;
  return fromMinutes(h * 60 + min);
}

/** Accepts YYYY-MM-DD only; the model is told today's date and must resolve "Thursday" itself. */
export function parseDate(input: string): string | null {
  const s = String(input || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? s : null;
}

/** All slot start times a business offers on a date, ignoring bookings. */
export function slotsFor(biz: Pick<Business, "hours" | "slotMinutes">, date: string): string[] {
  const hours = (biz.hours as WeeklyHours)[weekdayKey(date)];
  if (!hours) return [];
  const out: string[] = [];
  const end = toMinutes(hours[1]);
  for (let t = toMinutes(hours[0]); t + biz.slotMinutes <= end; t += biz.slotMinutes) out.push(fromMinutes(t));
  return out;
}

export function upcomingDays(biz: Business, count: number, now = new Date()): string[] {
  const today = nowIn(biz.timezone, now).date;
  return Array.from({ length: count }, (_, i) => addDays(today, i));
}
