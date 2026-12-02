import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function Home() {
  return (
    <main className="center">
      <div className="authcard" style={{ width: "min(560px,100%)" }}>
        <Logo height={32} />
        <h1>UDREAM Desk</h1>
        <p style={{ margin: 0, color: "var(--mute)" }}>
          An AI receptionist for local businesses. It answers web chat, texts and calls in English, Spanish, Mandarin and Cantonese,
          quotes from your price list, books into your calendar and hands safety issues to a person.
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn pri" href="/app">Open the console</Link>
          <Link className="btn" href="/w/pico-auto-care">Try the demo chat</Link>
          <Link className="btn" href="/showcase">Watch the demo</Link>
        </div>
      </div>
    </main>
  );
}
