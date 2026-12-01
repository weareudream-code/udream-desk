/* eslint-disable @typescript-eslint/no-explicit-any */
import { requireBusiness, LANG_LABEL, CHANNEL_LABEL } from "@/lib/console";

export default async function Analytics({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { sb, biz } = await requireBusiness(slug);
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const [{ data: convs }, { data: booked }] = await Promise.all([
    sb.from("conversations").select("id,status,channel,language,created_at").eq("business_id", biz.id).gte("created_at", since),
    sb.from("appointments").select("id,source").eq("business_id", biz.id).gte("created_at", since),
  ]);
  const c = (convs ?? []) as any[];
  const aiBooked = (booked ?? []).filter((b: any) => b.source === "ai").length;
  const handed = c.filter((x) => x.status === "handed_off").length;
  const rate = c.length ? Math.round((aiBooked / c.length) * 100) : 0;
  const by = (k: string) => Object.entries(c.reduce((m: Record<string, number>, x) => ((m[x[k] ?? "—"] = (m[x[k] ?? "—"] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const days = Array.from({ length: 7 }, (_, i) => new Date(Date.now() - (6 - i) * 86400000).toLocaleDateString("en-US", { weekday: "short", timeZone: biz.timezone }));
  const perDay = days.map((d) => c.filter((x) => new Date(x.created_at).toLocaleDateString("en-US", { weekday: "short", timeZone: biz.timezone }) === d));
  const max = Math.max(1, ...perDay.map((p) => p.length));
  const Bars = ({ rows, label }: { rows: [string, number][]; label: (k: string) => string }) => {
    const m = Math.max(1, ...rows.map((r) => r[1]));
    return <div className="bars">{rows.length ? rows.map(([k, n]) => <div key={k} className="br"><span>{label(k)}</span><div className="tr"><span style={{ width: `${(n / m) * 100}%`, background: "var(--ink)" }} /></div><span className="n">{n}</span></div>) : <p className="empty">No conversations yet</p>}</div>;
  };
  return (
    <div className="page">
      <div className="ph"><div><h1>Last 7 days</h1><p>{c.length ? `The receptionist booked ${rate}% of conversations and handed ${handed} to staff` : "Numbers appear once customers start chatting"}</p></div></div>
      <div className="kpis">
        <div className="kpi"><div className="l">Conversations</div><div className="v">{c.length}</div></div>
        <div className="kpi"><div className="l">Booked by AI</div><div className="v">{aiBooked}</div><div className="d">{rate}% of conversations</div></div>
        <div className="kpi"><div className="l">Handed to staff</div><div className="v">{handed}</div></div>
        <div className="kpi"><div className="l">Channels in use</div><div className="v">{by("channel").length}</div></div>
      </div>
      <div className="two">
        <div className="panel"><div className="ph2">Conversations by day</div>
          <div className="bars">{perDay.map((p, i) => {
            const bk = p.filter((x) => x.status === "booked").length, ho = p.filter((x) => x.status === "handed_off").length;
            return <div key={i} className="br"><span>{days[i]}</span><div className="tr" style={{ width: `${(p.length / max) * 100}%` }}>{p.length > 0 && <><span style={{ width: `${(bk / p.length) * 100}%`, background: "var(--grn)" }} /><span style={{ width: `${(ho / p.length) * 100}%`, background: "var(--red)" }} /><span style={{ flex: 1, background: "var(--line)" }} /></>}</div><span className="n">{p.length}</span></div>;
          })}</div>
          <div className="leg" style={{ padding: "0 18px 14px" }}><span><i style={{ background: "var(--grn)" }} />Booked</span><span><i style={{ background: "var(--red)" }} />Handed off</span><span><i style={{ background: "var(--line)" }} />Answered</span></div>
        </div>
        <div style={{ display: "grid", gap: 20 }}>
          <div className="panel"><div className="ph2">By language</div><Bars rows={by("language")} label={(k) => LANG_LABEL[k] ?? k} /></div>
          <div className="panel"><div className="ph2">By channel</div><Bars rows={by("channel")} label={(k) => CHANNEL_LABEL[k] ?? k} /></div>
        </div>
      </div>
    </div>
  );
}
