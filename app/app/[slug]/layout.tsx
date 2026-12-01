import { requireBusiness } from "@/lib/console";
import { BusinessPicker, Rail } from "@/components/Shell";
import { signOut } from "../actions";

export default async function BizLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { sb, user, biz, all } = await requireBusiness(slug);
  const { count } = await sb.from("conversations").select("id", { count: "exact", head: true }).eq("business_id", biz.id).eq("status", "handed_off");
  const days = Object.keys(biz.hours).length;
  return (
    <div className="app">
      <Rail slug={slug} needsYou={count ?? 0} initials={(user.email ?? "?").slice(0, 2).toUpperCase()} />
      <div className="main">
        <header className="top">
          <div className="ws"><i>{biz.name[0]}</i><BusinessPicker slug={slug} all={all} /></div>
          <span className="pill hide-sm">{biz.timezone.split("/").pop()?.replace("_", " ")} · open {days} days</span>
          <div className="sp" />
          <span className={`pill ${count ? "red" : "on"}`}>{count ? `${count} need you` : "AI receptionist on"}</span>
          <form action={signOut}><button className="btn" type="submit">Sign out</button></form>
        </header>
        {children}
      </div>
    </div>
  );
}
