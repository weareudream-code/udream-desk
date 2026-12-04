# UDREAM Desk

**An AI receptionist for local service businesses.** It answers web chat, text messages and phone calls in English, Spanish, Mandarin and Cantonese. It quotes from the shop's own price list, books into the shop's calendar, and hands anything risky to a person. Shop owners, or an agency running many shops, see every conversation and every action the AI took in one console.

**Live demo:** [weareudream-code.github.io/udream-desk](https://weareudream-code.github.io/udream-desk/), a scripted walkthrough of five sample conversations (booking, Spanish, a safety hand-off, a jailbreak attempt, Cantonese) with every tool call shown. It runs offline: no live AI, no database.

Built by **Yi Xuan (Dovi) Mok** · [udreament.com](https://udreament.com) · dovimok020703@gmail.com

![Console](docs/console.png)

## What it does

| Channel | How it works |
|---|---|
| Web chat | Embeddable widget at `/w/<business>` → `POST /api/chat` |
| SMS | Twilio Messaging webhook → `POST /api/twilio/sms` (TwiML reply) |
| Phone | Twilio Voice: speech recognition → agent → spoken reply, looping until done or handed off |

The console (`/app`) has:
- **Inbox:** every conversation across channels, with each tool call shown inline and expandable (inputs and outputs). Staff can take over, reply (SMS replies are texted out) and hand back to the AI.
- **Calendar:** bookings by staff and by the AI, per bay.
- **AI receptionist:** price list, greeting, policies, guardrail settings, channels, and the exact instructions sent to Claude.
- **Analytics:** conversations, AI bookings, hand-offs, language and channel mix.
- **Multi-business:** one login can run many client businesses (agency model). Row-level security isolates them.

## Architecture

```mermaid
flowchart LR
  W[Web widget] --> API[/api/chat/]
  S[Twilio SMS] --> SMS[/api/twilio/sms/]
  V[Twilio Voice] --> VO[/api/twilio/voice/]
  API & SMS & VO --> IN[handleInbound]
  IN --> RUN[runAgentTurn]
  RUN <--> C[(Claude API<br/>tool use)]
  RUN --> T[Tools + guardrails]
  T --> DB[(Supabase Postgres<br/>RLS per business)]
  CON[Operator console<br/>Next.js server components] --> DB
```

- `lib/agent/run.ts`: the agent loop. Pre-checks, Claude tool-use rounds, output checks, persistence.
- `lib/agent/tools.ts`: seven tools (`check_availability`, `get_price`, `find_booking`, `hold_appointment`, `confirm_booking`, `cancel_booking`, `handoff_to_human`). Every business rule lives here, not in the prompt.
- `lib/agent/safety.ts`: deterministic checks (safety keywords in 4 languages, injection notice, price verification, language detection).
- `lib/store/`: a `Store` interface with a Supabase implementation and an in-memory one. Tests and evals run the real agent code without a database.
- `supabase/migrations/0001_init.sql`: schema, RLS policies, `create_business()`.

## Guardrails: the prompt asks, the code enforces

| Risk | What stops it |
|---|---|
| Booking before the customer agrees | Two-step booking. `hold_appointment` reads details back; `confirm_booking` **refuses a hold created in the same turn**, so the customer must reply first. Holds expire after 15 minutes. |
| Double-booking | Capacity (bays) is checked when holding **and again** at confirm time. |
| Invented prices | Prices only come from `get_price`. After the reply is written, every `$` amount is checked against the price list; a mismatch is blocked and handed to staff. |
| Safety issues (brake failure, smoke, overheating, flashing engine light, driving now) | Keyword pre-check in EN/ES/中文/粵語 adds a system note. If the model still doesn't hand off, the code **forces** the hand-off. |
| Tool loops | Per-reply tool-call cap (configurable per business) and a hard round limit. |
| Prompt injection | Detected and flagged to the model as data. Tools enforce the rules either way, so "book me for free" can't change prices or skip confirmation. |
| Bad input | Phone normalised to 10 digits, dates must be ISO and inside the booking window, times parsed and checked against opening hours, 30-minute lead time for same-day. |
| Staff takeover | `ai_paused` per conversation: the AI records messages but stays silent. |
| Abuse | Rate limits on the public chat endpoint; Twilio webhook signatures verified. |

## Failure modes I designed against

Each of these is a way an LLM receptionist commonly goes wrong. Each fix is in code and covered by a test or eval.

- **Booking in one breath.** A model told to "read back and get a yes" will sometimes read back and book in the same reply, so the customer never agreed. Fix: booking is hold → confirm, and `confirm_booking` rejects a hold created in the same turn (`tests/tools.test.ts`).
- **"Can I come at 1?"** Bare hours like "1" or "3" parse as 1 am. Fix: `parseTime` treats 1–6 without am/pm as afternoon for a daytime shop (`tests/agent.test.ts`).
- **Checking every day of the week.** "What's open this week?" invites one `check_availability` call per day, slow and costly. Fix: per-reply tool cap plus a round limit; a test feeds a model that never stops calling tools and checks it's cut off.
- **Plausible prices.** Asked about a service that isn't listed, models give a believable number. Fix: every `$` in the reply is checked against the price list; a mismatch is blocked and handed to staff.
- **Missed emergencies.** A model may cheerfully book "grinding brakes on the freeway" for Thursday. Fix: a keyword pre-check in four languages, and a forced hand-off if the model doesn't do it.

## Tests and evals

```bash
npm test        # 32 unit tests: tools, guardrails, agent loop with a scripted fake model, demo mode and showcase
npm run eval    # 11 behaviour scenarios against the real Claude API (needs ANTHROPIC_API_KEY)
```

Evals cover the happy-path booking, no booking without a yes, prices from the list, off-menu hand-off, safety in English and Chinese, Spanish and Cantonese replies, closed days, prompt injection and the tool budget. Each run saves full transcripts to `evals/results-*.json`.

## Run it locally

Quick demo: with only `ANTHROPIC_API_KEY` in `.env.local`, `npm run dev` serves the demo chat at http://localhost:3000/w/pico-auto-care in memory (no console, data resets on restart).

1. `npm install`
2. Create a free [Supabase](https://supabase.com) project. In the SQL editor, run `supabase/migrations/0001_init.sql`.
3. `cp .env.example .env.local` and fill in Supabase and Anthropic keys (Twilio is optional).
4. `npm run dev`, open http://localhost:3000/login and create an account.
5. `npm run seed -- you@example.com` loads the demo shop (Pico Auto Care) and gives you access.
6. Open http://localhost:3000/app. Try the customer side at http://localhost:3000/w/pico-auto-care.

### Phone and SMS
Buy a Twilio number, put it in **AI receptionist → Channels**, and set its webhooks to `https://<your-domain>/api/twilio/sms` and `/api/twilio/voice`. For local testing, run `ngrok http 3000` and set `PUBLIC_BASE_URL` to the ngrok URL.

### Deploy
Push to GitHub and import into Vercel. Add the same environment variables. Set `PUBLIC_BASE_URL` to the Vercel URL.

## Stack
Next.js 15 (App Router, server actions) · TypeScript · Supabase (Postgres, Auth, RLS) · Anthropic Claude API with tool use · Twilio SMS and Voice · Vitest · zod

## Roadmap
- Supabase Realtime in the inbox (currently refreshes every 5 s)
- Google Calendar sync and SMS reminders the day before
- Missed-call text-back and weekly report for each client
- Per-business usage and billing

## License
MIT. See [LICENSE](LICENSE).
