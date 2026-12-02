"use client";
import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { Logo } from "@/components/Logo";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = browserClient();
    const { error } = mode === "in" ? await sb.auth.signInWithPassword({ email, password }) : await sb.auth.signUp({ email, password });
    setBusy(false);
    if (error) return setMsg(error.message);
    if (mode === "up") return setMsg("Check your email to confirm your account, then sign in.");
    const next = new URLSearchParams(location.search).get("next") ?? "/app";
    location.href = next.startsWith("/") ? next : "/app";
  }

  return (
    <main className="center">
      <form className="authcard" onSubmit={submit}>
        <a href="/" aria-label="UDREAM Desk home"><Logo height={28} /></a>
        <h1>{mode === "in" ? "Sign in to UDREAM Desk" : "Create your account"}</h1>
        <label className="field"><span>Email</span><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label className="field"><span>Password</span><input className="input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} /></label>
        {msg && <p className="err">{msg}</p>}
        <button className="btn pri" disabled={busy} style={{ justifyContent: "center", minHeight: 42 }}>{busy ? "…" : mode === "in" ? "Sign in" : "Create account"}</button>
        <button type="button" className="btn" style={{ justifyContent: "center" }} onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </form>
    </main>
  );
}
