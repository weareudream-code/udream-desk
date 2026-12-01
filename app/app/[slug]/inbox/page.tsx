/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { requireBusiness, STATUS_LABEL, STATUS_TONE, CHANNEL_LABEL, LANG_LABEL, colorFor, initials, ago } from "@/lib/console";
import { toMessage } from "@/lib/store/supabase";
import { stepText } from "@/lib/steps";
import { label12 } from "@/lib/time";
import { AutoRefresh } from "@/components/AutoRefresh";
import { resolveConversation, setAiPaused, staffReply } from "../../actions";

const FILTERS = [["all", "All"], ["handed_off", "Needs you"], ["booked", "Booked"], ["open", "Open"]] as const;

export default async function Inbox({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ c?: string; f?: string }> }) {
  const { slug } = await params;
  const { c, f = "all" } = await searchParams;
  const { sb, biz } = await requireBusiness(slug);

  let q = sb.from("conversations").select("*, customers(name,phone,vehicle)").eq("business_id", biz.id).order("updated_at", { ascending: false }).limit(60);
  if (f !== "all") q = q.eq("status", f);
  const { data: convs = [] } = await q;
  const list = (convs ?? []) as any[];
  const ids = list.map((x) => x.id);
  const { data: lastMsgs } = ids.length
    ? await sb.from("messages").select("conversation_id,content,role").in("conversation_id", ids).in("role", ["customer", "assistant", "staff"]).order("id", { ascending: false }).limit(400)
    : { data: [] as any[] };
  const preview = new Map<string, string>();
  for (const m of lastMsgs ?? []) if (!preview.has(m.conversation_id)) preview.set(m.conversation_id, m.content);

  const current = list.find((x) => x.id === c) ?? list[0];
  const { data: msgRows } = current ? await sb.from("messages").select("*").eq("conversation_id", current.id).order("id").limit(200) : { data: [] };
  const msgs = (msgRows ?? []).map(toMessage);
  const cust = current?.customers ?? null;
  const name = cust?.name ?? (current?.channel === "web" ? "Website visitor" : current?.external_id);
  const { data: appts } = cust?.phone
    ? await sb.from("appointments").select("*").eq("business_id", biz.id).eq("phone", cust.phone).eq("status", "booked").order("date")
    : { data: [] as any[] };

  return (
    <div className="inbox">
      <AutoRefresh />
      <aside className="list" aria-label="Conversations">
        <div className="lh"><h1>Inbox</h1><a className="btn" href={`/w/${slug}`} target="_blank" rel="noreferrer">Test as customer</a></div>
        <nav className="tabs">
          {FILTERS.map(([k, l]) => <Link key={k} href={`?f=${k}`} aria-current={f === k ? "page" : undefined}>{l}</Link>)}
        </nav>
        <div className="threads">
          {list.length === 0 && <p className="empty" style={{ padding: 16 }}>No conversations yet. Open the test chat to start one.</p>}
          {list.map((x) => {
            const n = x.customers?.name ?? (x.channel === "web" ? "Website visitor" : x.external_id);
            return (
              <Link key={x.id} className="th" href={`?f=${f}&c=${x.id}`} aria-current={current?.id === x.id ? "page" : undefined}>
                <span className="av" style={{ background: colorFor(x.id) }}>{initials(x.customers?.name, x.channel === "web" ? "W" : "#")}</span>
                <span className="nm">{n}</span>
                <span className="tm">{ago(x.updated_at, biz.timezone)}</span>
                <span className="pv">{preview.get(x.id) ?? ""}</span>
                <span className="mt">
                  <span className={`pill ${STATUS_TONE[x.status] ?? ""}`}>{STATUS_LABEL[x.status]}</span>
                  <span className="pill">{CHANNEL_LABEL[x.channel]}</span>
                  {x.language && <span className="pill">{LANG_LABEL[x.language] ?? x.language}</span>}
                </span>
              </Link>
            );
          })}
        </div>
      </aside>

      <section className="thread">
        {current ? (
          <>
            <div className="tbar">
              <h2>{name}</h2>
              <span className="pill">{CHANNEL_LABEL[current.channel]}</span>
              <span className={`pill ${STATUS_TONE[current.status] ?? ""}`}>{STATUS_LABEL[current.status]}</span>
              {current.ai_paused && <span className="pill amb">AI paused</span>}
              <span className="sp" />
              <form action={setAiPaused.bind(null, slug, current.id, !current.ai_paused)}>
                <button className={`btn ${current.ai_paused ? "" : "pri"}`}>{current.ai_paused ? "Hand back to AI" : "Take over"}</button>
              </form>
              {current.status !== "resolved" && <form action={resolveConversation.bind(null, slug, current.id)}><button className="btn">Resolve</button></form>}
            </div>
            <div className="msgs">
              {msgs.map((m) => {
                if (m.role === "tool") {
                  const ok = m.toolOk !== false;
                  return (
                    <div key={m.id} className={`step${ok ? "" : " err"}`}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d={ok ? "M5 12l5 5 9-10" : "M12 8v5M12 17h.01"} /></svg>
                      <details><summary>{stepText(m.toolName ?? "", m.toolInput, m.toolOutput, ok)}</summary><pre>{JSON.stringify({ input: m.toolInput, output: m.toolOutput }, null, 2)}</pre></details>
                    </div>
                  );
                }
                if (m.role === "system") return <div key={m.id} className="sysl">{m.content}</div>;
                const mine = m.role !== "customer";
                return (
                  <div key={m.id} className={`row ${mine ? "ai" : "cu"}${m.role === "staff" ? " staff" : ""}`}>
                    <div className={`mav ${m.role === "assistant" ? "bot" : m.role === "staff" ? "staff" : ""}`}>{m.role === "assistant" ? "AI" : m.role === "staff" ? "ST" : initials(cust?.name, "C")}</div>
                    <div>
                      <p className="who">{m.role === "assistant" ? "AI receptionist" : m.role === "staff" ? "Staff" : name}</p>
                      <div className="bub">{m.content}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <form className="comp" action={staffReply.bind(null, slug, current.id)}>
              <div className="cbox">
                <textarea name="text" rows={1} placeholder={current.channel === "sms" ? "Reply by text as staff (pauses the AI)…" : "Add a staff reply (pauses the AI)…"} aria-label="Staff reply" />
                <button className="send" aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
              </div>
              <p className="hint">Replying takes over from the AI for this conversation. Use “Hand back to AI” to resume.</p>
            </form>
          </>
        ) : (
          <div className="msgs"><p className="empty">Nothing selected.</p></div>
        )}
      </section>

      <aside className="side" aria-label="Customer">
        {current && (
          <>
            <div className="sec"><div className="prof"><span className="av" style={{ background: colorFor(current.id), width: 44, height: 44 }}>{initials(cust?.name, "C")}</span><div><b>{name}</b><div className="foot">{cust?.phone ? cust.phone.replace(/(\d{3})(\d{3})(\d{4})/, "($1) $2-$3") : "No phone yet"}</div></div></div></div>
            <div className="sec"><h3>Summary</h3><p style={{ margin: 0, fontSize: 13 }}>{current.summary ?? "The receptionist will summarise once something happens."}</p></div>
            <div className="sec"><h3>Upcoming</h3>
              {(appts ?? []).length ? (appts as any[]).map((a) => <div key={a.id} className="appt"><b>{a.service}</b>{a.date} · {label12(a.time)}<div className="foot">{a.confirmation} · booked by {a.source === "ai" ? "AI receptionist" : "staff"}</div></div>) : <p className="empty">No appointment yet</p>}
            </div>
            <div className="sec"><h3>Details</h3><dl className="kv"><dt>Vehicle</dt><dd>{cust?.vehicle ?? "Unknown"}</dd><dt>Channel</dt><dd>{CHANNEL_LABEL[current.channel]}</dd><dt>Language</dt><dd>{LANG_LABEL[current.language] ?? "—"}</dd><dt>Turns</dt><dd>{current.turn}</dd></dl></div>
          </>
        )}
      </aside>
    </div>
  );
}
