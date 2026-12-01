import { redirect } from "next/navigation";
import { currentUser } from "@/lib/console";
import { createBusiness } from "./actions";

export default async function AppHome() {
  const { sb } = await currentUser();
  const { data } = await sb.from("businesses").select("slug").order("created_at").limit(1);
  if (data?.[0]) redirect(`/app/${data[0].slug}/inbox`);
  return (
    <main className="center">
      <form className="authcard" action={createBusiness}>
        <h1>Add your first business</h1>
        <p style={{ margin: 0, color: "var(--mute)" }}>You can add more client businesses later. Each gets its own receptionist, calendar and inbox.</p>
        <label className="field"><span>Business name</span><input className="input" name="name" required minLength={2} placeholder="Pico Auto Care" /></label>
        <button className="btn pri" style={{ justifyContent: "center", minHeight: 42 }}>Create</button>
      </form>
    </main>
  );
}
