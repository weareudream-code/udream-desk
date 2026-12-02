"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo } from "@/components/Logo";

const ICONS: Record<string, React.ReactNode> = {
  inbox: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 13h4l2 3h4l2-3h4" /><path d="M5.5 5h13L21 13v6H3v-6z" /></svg>,
  calendar: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>,
  agent: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="5" y="8" width="14" height="11" rx="3" /><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5" /></svg>,
  analytics: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
};
const TITLES: Record<string, string> = { inbox: "Inbox", calendar: "Calendar", agent: "AI receptionist", analytics: "Analytics" };

export function Rail({ slug, needsYou, initials }: { slug: string; needsYou: number; initials: string }) {
  const path = usePathname();
  return (
    <nav className="rail" aria-label="Main">
      <Link className="rail-logo" href="/app" title="UDREAM Desk"><Logo tone="white" height={14} /></Link>
      {Object.keys(ICONS).map((k) => (
        <Link key={k} className="nav" href={`/app/${slug}/${k}`} title={TITLES[k]} aria-current={path?.startsWith(`/app/${slug}/${k}`) ? "page" : undefined}>
          {ICONS[k]}
          {k === "inbox" && needsYou > 0 && <span className="dot" />}
        </Link>
      ))}
      <span className="me" title="Signed in">{initials}</span>
    </nav>
  );
}

export function BusinessPicker({ slug, all }: { slug: string; all: { slug: string; name: string }[] }) {
  const router = useRouter();
  const path = usePathname() ?? "";
  const section = path.split("/")[3] ?? "inbox";
  return (
    <select aria-label="Business" value={slug} onChange={(e) => (e.target.value === "__new" ? router.push("/app/new") : router.push(`/app/${e.target.value}/${section}`))}>
      {all.map((b) => <option key={b.slug} value={b.slug}>{b.name}</option>)}
      <option value="__new">+ Add a business</option>
    </select>
  );
}
