"use client";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";

type Msg = { who: "c" | "a" | "sys"; text: string };

/** Customer-facing chat. Embed with <iframe src="/w/your-slug">. */
export function ChatWidget({ slug, name, greeting }: { slug: string; name: string; greeting: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ who: "a", text: greeting }]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const session = useRef("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      session.current = localStorage.getItem(`ud_${slug}`) ?? "";
      if (!session.current) {
        session.current = crypto.randomUUID();
        localStorage.setItem(`ud_${slug}`, session.current);
      }
    } catch {
      session.current = crypto.randomUUID();
    }
  }, [slug]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    setMsgs((m) => [...m, { who: "c", text: t }]);
    setBusy(true);
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ business: slug, sessionId: session.current, message: t }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? "Something went wrong");
      if (j.reply) setMsgs((m) => [...m, { who: "a", text: j.reply }]);
      else setMsgs((m) => [...m, { who: "sys", text: "A team member will reply here shortly." }]);
    } catch (err) {
      setMsgs((m) => [...m, { who: "sys", text: err instanceof Error ? err.message : "Connection problem" }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="widget">
      <header className="whead"><span className="av" style={{ background: "var(--red)", width: 32, height: 32 }}>AI</span><div><b>{name}</b><small>Usually replies in seconds · English, Español, 中文</small></div></header>
      <div className="msgs" aria-live="polite">
        {msgs.map((m, i) =>
          m.who === "sys" ? <div key={i} className="sysl">{m.text}</div> : (
            <div key={i} className={`row ${m.who === "a" ? "cu" : "ai"}`}><div><div className="bub">{m.text}</div></div></div>
          ),
        )}
        {busy && <div className="row cu"><div><div className="bub typing">Typing…</div></div></div>}
        <div ref={end} />
      </div>
      <form className="comp" onSubmit={send}>
        <div className="cbox">
          <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Ask about a price, opening or booking…" aria-label="Message" maxLength={2000} />
          <button className="send" disabled={busy || !text.trim()} aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
        </div>
        <p className="hint powered">Powered by <Logo height={11} /> Desk</p>
      </form>
    </main>
  );
}
