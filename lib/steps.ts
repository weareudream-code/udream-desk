/* eslint-disable @typescript-eslint/no-explicit-any */
/** Human-readable line for a tool call in the inbox timeline. */
export function stepText(name: string, input: any, output: any, ok: boolean): string {
  if (!ok) return `${name.replace(/_/g, " ")} refused: ${output?.error ?? "error"}`;
  switch (name) {
    case "check_availability":
      return output?.closed ? `Checked ${output?.date}: closed` : `Checked availability ${output?.date}: ${output?.open?.length ?? 0} open`;
    case "get_price":
      return `Quoted ${output?.service} from $${output?.from_usd}`;
    case "find_booking":
      return `Searched bookings: ${output?.bookings?.length ?? 0} found`;
    case "hold_appointment":
      return `Held slot for confirmation: ${output?.readback ?? ""}`;
    case "confirm_booking":
      return `Booked ${output?.service} ${output?.date} ${output?.time} · ${output?.confirmation}`;
    case "cancel_booking":
      return `Cancelled ${output?.confirmation}`;
    case "handoff_to_human":
      return `Handed off to staff: ${input?.reason ?? ""}`;
    default:
      return name;
  }
}
