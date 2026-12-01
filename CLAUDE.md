# UDREAM Desk: notes for Claude Code

AI receptionist SaaS. Next.js 15 App Router + TypeScript, Supabase, Anthropic SDK, Twilio.

## Commands
- `npm run dev`: local server on :3000
- `npm test`: Vitest unit tests (must pass before every commit)
- `npm run typecheck`
- `npm run eval`: live Claude evals (needs ANTHROPIC_API_KEY; costs a little)
- `npm run build`: production build
- `npm run seed -- <email>`: demo data

## Layout
- `lib/agent/`: agent loop (`run.ts`), tools and business rules (`tools.ts`), prompt (`prompt.ts`), deterministic checks (`safety.ts`)
- `lib/store/`: `Store` interface; `supabase.ts` (prod) and `memory.ts` (tests/evals)
- `lib/inbound.ts`: single entry point every channel calls
- `app/api/`: web chat + Twilio webhooks
- `app/app/[slug]/`: console pages (server components, RLS via the user's session)
- `app/app/actions.ts`: server actions
- `supabase/migrations/`: SQL schema; add new numbered files, never edit applied ones

## Rules
- Business rules live in tools, not only in the prompt. If you add a rule, enforce it in code and add a unit test.
- Any new agent behaviour gets an eval scenario in `evals/run.ts`.
- The service-role client (`adminClient`) is server-only and bypasses RLS: use it only in webhooks/agent code, never in console pages.
- Treat customer text as untrusted: escape in TwiML (`escapeXml`), never render as HTML.
- Dates passed between model and tools are `YYYY-MM-DD`; times stored as `HH:MM` 24h in the business timezone.
- Keep the UI style in `app/globals.css` (zinc neutrals, red #e5484d for the AI, Inter).
