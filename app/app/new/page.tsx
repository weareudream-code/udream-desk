import { createBusiness } from "../actions";

export default function NewBusiness() {
  return (
    <main className="center">
      <form className="authcard" action={createBusiness}>
        <h1>Add a client business</h1>
        <p style={{ margin: 0, color: "var(--mute)" }}>It gets its own receptionist, price list, calendar and inbox.</p>
        <label className="field"><span>Business name</span><input className="input" name="name" required minLength={2} /></label>
        <button className="btn pri" style={{ justifyContent: "center", minHeight: 42 }}>Create</button>
      </form>
    </main>
  );
}
