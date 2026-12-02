"use client";
import { useEffect, useRef, useState } from "react";
import { SCENARIOS, SHOWCASE_BUSINESS, type ToolCall } from "@/lib/showcase";
import { Logo } from "@/components/Logo";

type Msg = { who: "c" | "a" | "sys"; text: string };
type Logged = ToolCall & { id: number };

const fmt = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return `[${v.map(fmt).join(", ")}]`;
  if (v && typeof v === "object") return `{${Object.entries(v).map(([k, x]) => `${k}: ${fmt(x)}`).join(", ")}}`;
  return String(v);
};
const clip = (s: string, n = 110) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

/** Offline, scripted playback of pre-written conversations. No network, no model. */
export function Showcase() {
  const [sid, setSid] = useState(SCENARIOS[0].id);
  const [run, setRun] = useState(0);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([{ who: "a", text: SHOWCASE_BUSINESS.greeting }]);
  const [calls, setCalls] = useState<Logged[]>([]);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const speedRef = useRef(speed);
  const pausedRef = useRef(paused);
  const end = useRef<HTMLDivElement>(null);
  const callsEnd = useRef<HTMLDivElement>(null);
  speedRef.current = speed;
  pausedRef.current = paused;

  const scenario = SCENARIOS.find((s) => s.id === sid) ?? SCENARIOS[0];

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, typing, draft]);
  useEffect(() => { callsEnd.current?.scrollIntoView({ block: "nearest" }); }, [calls]);

  useEffect(() => {
    let dead = false;
    const timers = new Set<number>();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const arm = (d: number) => {
          const t = window.setTimeout(() => {
            timers.delete(t);
            if (dead) return;
            if (pausedRef.current) arm(150);
            else resolve();
          }, d);
          timers.add(t);
        };
        arm(ms / speedRef.current);
      });

    setMsgs([{ who: "a", text: SHOWCASE_BUSINESS.greeting }]);
    setCalls([]);
    setTyping(false);
    setDraft("");
    setDone(false);

    (async () => {
      let n = 0;
      await wait(900);
      for (const step of scenario.steps) {
        if (step.from === "customer") {
          if (!reduced) {
            for (let i = 1; i <= step.text.length; i++) {
              setDraft(step.text.slice(0, i));
              await wait(28);
            }
            await wait(350);
          } else {
            await wait(400);
          }
          setDraft("");
          setMsgs((m) => [...m, { who: "c", text: step.text }]);
        } else {
          setTyping(true);
          await wait(reduced ? 400 : 700);
          for (const c of step.calls ?? []) {
            setCalls((l) => [...l, { ...c, id: ++n }]);
            await wait(reduced ? 200 : 600);
          }
          await wait(reduced ? 200 : 500);
          setTyping(false);
          setMsgs((m) => [...m, { who: "a", text: step.text }]);
        }
        await wait(800);
      }
      setDone(true);
    })();

    return () => {
      dead = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [scenario, run]);

  const restart = () => {
    setPaused(false);
    setRun((r) => r + 1);
  };

  return (
    <div className="sc">
      <header className="sc-top">
        <Logo height={30} />
        <div>
          <h1>UDREAM Desk: see it work</h1>
          <p>Scripted demo of a real shop's assistant. Same chat, same booking rules, no live AI.</p>
        </div>
      </header>

      <div className="sc-grid">
        <aside className="sc-pick" aria-label="Scenarios">
          <h2 className="sc-h">Scenario</h2>
          {SCENARIOS.map((s) => (
            <button key={s.id} className={`sc-card${s.id === sid ? " on" : ""}`} aria-pressed={s.id === sid} onClick={() => { setSid(s.id); setPaused(false); }}>
              <b>{s.title}</b>
              <span>{s.blurb}</span>
            </button>
          ))}
          <div className="sc-ctl">
            <button className="btn pri" onClick={restart}>Restart</button>
            <button className="btn" onClick={() => setPaused((p) => !p)} disabled={done}>{paused ? "Play" : "Pause"}</button>
            <button className="btn" onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))} aria-label="Playback speed">{speed}x</button>
          </div>
        </aside>

        <div className="sc-chat">
          <div className="widget">
            <header className="whead"><span className="av" style={{ background: "var(--red)", width: 32, height: 32 }}>AI</span><div><b>{SHOWCASE_BUSINESS.name}</b><small>Usually replies in seconds · English, Español, 中文</small></div></header>
            <div className="msgs" aria-live="polite">
              {msgs.map((m, i) => (
                <div key={i} className={`row ${m.who === "a" ? "cu" : "ai"}`}><div><div className="bub">{m.text}</div></div></div>
              ))}
              {typing && <div className="row cu"><div><div className="bub typing">Typing…</div></div></div>}
              {done && <div className="sysl">End of demo conversation</div>}
              <div ref={end} />
            </div>
            <div className="comp">
              <div className="cbox">
                <textarea rows={1} value={draft} readOnly placeholder="Ask about a price, opening or booking…" aria-label="Message (demo)" />
                <button className="send" disabled aria-label="Send"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></button>
              </div>
              <p className="hint powered">Powered by <Logo height={11} /> Desk</p>
            </div>
          </div>
        </div>

        <aside className="sc-act" aria-label="AI actions">
          <h2 className="sc-h">AI actions</h2>
          <p className="sc-sub">Every tool call the assistant makes. Prices come only from the price list; bookings need a clear yes.</p>
          <div className="sc-log" aria-live="polite">
            {calls.length === 0 && <div className="sc-empty">No actions yet.</div>}
            {calls.map((c) => (
              <div key={c.id} className={`sc-call${c.ok ? "" : " blocked"}`}>
                <div className="sc-ch"><code>{c.name}</code><span className="pill">{c.ok ? "ok" : "blocked"}</span></div>
                <div className="sc-kv"><i>in</i><span>{clip(fmt(c.input))}</span></div>
                <div className="sc-kv"><i>out</i><span>{clip(fmt(c.result))}</span></div>
              </div>
            ))}
            <div ref={callsEnd} />
          </div>
        </aside>
      </div>
    </div>
  );
}
