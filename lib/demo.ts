import type { Business } from "@/lib/types";

/** Sample shop used by the seed script, tests and evals. */
export const DEMO_BUSINESS: Business = {
  id: "00000000-0000-0000-0000-000000000001",
  slug: "pico-auto-care",
  name: "Pico Auto Care",
  timezone: "America/Los_Angeles",
  hours: {
    mon: ["08:00", "17:00"],
    tue: ["08:00", "17:00"],
    wed: ["08:00", "17:00"],
    thu: ["08:00", "17:00"],
    fri: ["08:00", "17:00"],
    sat: ["09:00", "14:00"],
  },
  slotMinutes: 60,
  bays: 2,
  bookingWindowDays: 14,
  services: [
    { name: "Oil change", fromUsd: 59, minutes: 45, note: "Synthetic blend, up to 5 qt" },
    { name: "Brake pads", fromUsd: 189, minutes: 90, note: "Per axle, pads and labor" },
    { name: "Tire rotation", fromUsd: 35, minutes: 30 },
    { name: "Diagnostic", fromUsd: 120, minutes: 60, note: "Credited toward the repair" },
    { name: "AC recharge", fromUsd: 149, minutes: 60, note: "Includes leak check" },
    { name: "Battery replacement", fromUsd: 179, minutes: 30, note: "Battery included, most cars" },
    { name: "Smog check", fromUsd: 49.95, minutes: 30, note: "Plus state certificate fee" },
    { name: "Alignment", fromUsd: 99, minutes: 60, note: "Four-wheel" },
  ],
  languages: ["en", "es", "zh", "yue"],
  greeting: "Hi, thanks for contacting Pico Auto Care! I can quote prices, check openings and book you in. What can I help with?",
  extraInstructions: "We don't do body work, paint or tinting. Loaner cars aren't available.",
  toolCallCap: 6,
  twilioNumber: null,
};
