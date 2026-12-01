import { requireBusiness } from "@/lib/console";
import { buildSystemPrompt } from "@/lib/agent/prompt";
import { toolSpecs } from "@/lib/agent/tools";
import { saveSettings } from "../../actions";

const LANGS = [["en", "English"], ["es", "Español"], ["zh", "普通话"], ["yue", "廣東話"]] as const;

export default async function Agent({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { biz } = await requireBusiness(slug);
  const rows = [...biz.services, { name: "", fromUsd: 0, minutes: 60, note: "" }, { name: "", fromUsd: 0, minutes: 60, note: "" }];
  const base = process.env.PUBLIC_BASE_URL ?? "";
  return (
    <div className="page">
      <div className="ph">
        <div><h1>AI receptionist</h1><p>What it knows, what it can do, and the limits it works under</p></div>
        <span className="pill on">Web chat{biz.twilioNumber ? ", SMS and phone" : ""}</span>
      </div>
      <form action={saveSettings.bind(null, slug)} className="two">
        <div style={{ display: "grid", gap: 20 }}>
          <div className="panel">
            <div className="ph2">Business</div>
            <div className="formgrid">
              <label className="field"><span>Name</span><input className="input" name="name" defaultValue={biz.name} required /></label>
              <label className="field"><span>Greeting</span><input className="input" name="greeting" defaultValue={biz.greeting} required /></label>
              <label className="field"><span>Notes for the receptionist (what you don&apos;t do, policies, parking…)</span><textarea className="input" name="extra" defaultValue={biz.extraInstructions} /></label>
            </div>
          </div>
          <div className="panel">
            <div className="ph2">Price list <span className="pill">The only prices it will quote</span></div>
            <div className="formgrid">
              <div className="svc foot"><span>Service</span><span>From $</span><span>Minutes</span><span>Note</span></div>
              {rows.map((s, i) => (
                <div key={i} className="svc">
                  <input className="input" name="svc_name" defaultValue={s.name} placeholder="New service" aria-label="Service" />
                  <input className="input" name="svc_price" type="number" step="0.01" min="0" defaultValue={s.fromUsd || ""} aria-label="Price" />
                  <input className="input" name="svc_min" type="number" min="5" defaultValue={s.minutes} aria-label="Minutes" />
                  <input className="input" name="svc_note" defaultValue={s.note ?? ""} aria-label="Note" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div style={{ display: "grid", gap: 20 }}>
          <div className="panel">
            <div className="ph2">Guardrails</div>
            <div className="formgrid">
              <label className="field"><span>Tool calls per reply (stops runaway loops)</span><input className="input" name="cap" type="number" min={2} max={12} defaultValue={biz.toolCallCap} /></label>
              <label className="field"><span>Bookings per slot (bays)</span><input className="input" name="bays" type="number" min={1} max={50} defaultValue={biz.bays} /></label>
              <label className="field"><span>Slot length (minutes)</span><input className="input" name="slot" type="number" min={15} max={240} defaultValue={biz.slotMinutes} /></label>
              <label className="field"><span>Book up to (days ahead)</span><input className="input" name="window" type="number" min={1} max={90} defaultValue={biz.bookingWindowDays} /></label>
              <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}><span>Languages</span>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>{LANGS.map(([k, l]) => <label key={k} style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" name={`lang_${k}`} defaultChecked={biz.languages.includes(k)} />{l}</label>)}</div>
              </fieldset>
              <p className="foot" style={{ margin: 0 }}>Always on: two-step booking (hold, then confirm on the customer&apos;s next message), prices only from the list, forced hand-off on safety keywords, injection notice.</p>
            </div>
          </div>
          <div className="panel">
            <div className="ph2">Channels</div>
            <div className="formgrid">
              <label className="field"><span>Website chat link (embed or share)</span><input className="input" readOnly value={`${base}/w/${slug}`} /></label>
              <label className="field"><span>Twilio phone number (E.164, e.g. +13235550100)</span><input className="input" name="twilio" defaultValue={biz.twilioNumber ?? ""} /></label>
              <p className="foot" style={{ margin: 0 }}>In Twilio, point Messaging to <code>{base}/api/twilio/sms</code> and Voice to <code>{base}/api/twilio/voice</code>.</p>
            </div>
          </div>
          <button className="btn red" style={{ justifyContent: "center", minHeight: 44 }}>Save changes</button>
        </div>
      </form>
      <div className="panel">
        <div className="ph2">Tools <span className="pill">{toolSpecs.length} connected</span></div>
        {toolSpecs.map((t) => <div key={t.name} className="tool"><code>{t.name}</code><span className="pill on">On</span><p>{t.description}</p></div>)}
      </div>
      <div className="panel"><div className="ph2">Instructions sent to Claude <span className="pill">Generated from your settings</span></div><pre className="prompt">{buildSystemPrompt(biz)}</pre></div>
    </div>
  );
}
