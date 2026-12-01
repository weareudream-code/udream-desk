/* eslint-disable @typescript-eslint/no-explicit-any */
import { requireBusiness } from "@/lib/console";
import { addDays, label12, nowIn, slotsFor } from "@/lib/time";
import { AutoRefresh } from "@/components/AutoRefresh";

export default async function Calendar({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ from?: string }> }) {
  const { slug } = await params;
  const { from } = await searchParams;
  const { sb, biz } = await requireBusiness(slug);
  const today = nowIn(biz.timezone).date;
  const start = from && /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : today;
  const days = Array.from({ length: 5 }, (_, i) => addDays(start, i));
  const { data } = await sb.from("appointments").select("*").eq("business_id", biz.id).eq("status", "booked").gte("date", days[0]).lte("date", days[4]);
  const appts = (data ?? []) as any[];
  const times = [...new Set(days.flatMap((d) => slotsFor(biz, d)))].sort();
  const aiCount = appts.filter((a) => a.source === "ai").length;
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  return (
    <div className="page">
      <AutoRefresh seconds={10} />
      <div className="ph">
        <div><h1>Service calendar</h1><p>{appts.length} bookings in view · {aiCount} made by the AI receptionist · {biz.bays} bay{biz.bays > 1 ? "s" : ""} per slot</p></div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn" href={`?from=${addDays(start, -5)}`}>← Earlier</a>
          <a className="btn" href="?">Today</a>
          <a className="btn" href={`?from=${addDays(start, 5)}`}>Later →</a>
        </div>
      </div>
      <div className="panel" style={{ overflowX: "auto" }}>
        <div className="cal" style={{ gridTemplateColumns: `78px repeat(5, minmax(120px, 1fr))` }}>
          <div className="h" style={{ borderLeft: 0 }} />
          {days.map((d) => <div key={d} className="h">{fmt(d).split(",")[0]}<span>{fmt(d).split(", ")[1] ?? ""}{d === today ? " · today" : ""}</span></div>)}
          {times.map((t) => [
            <div key={t} className="t">{label12(t)}</div>,
            ...days.map((d) => {
              const open = slotsFor(biz, d).includes(t);
              const here = appts.filter((a) => a.date === d && a.time === t);
              return (
                <div key={d + t} className={`c${open ? "" : " closed"}`}>
                  {here.map((a) => <div key={a.id} className={`ev${a.source === "ai" ? " ag" : ""}`}><b>{a.customer_name}</b>{a.service}</div>)}
                </div>
              );
            }),
          ])}
        </div>
      </div>
      <div className="leg"><span><i style={{ background: "var(--mute)" }} />Booked by staff</span><span><i style={{ background: "var(--red)" }} />Booked by AI receptionist</span><span><i style={{ background: "var(--surf2)", border: "1px solid var(--line)" }} />Closed</span></div>
    </div>
  );
}
