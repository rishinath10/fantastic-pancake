# Notes for Claude Code

- Web app: React 19 + Vite 6 + Tailwind 4 + supabase-js, hash routing (`HashRouter`) so it runs on GitHub Pages. Run `npm run build` before committing.
- Backend: one Supabase Edge Function `platform` (Deno) at `supabase/functions/platform`, routed by the last path segment. Deployed with verify_jwt = false; admin routes call `requireAdmin`. Type-check with `deno check supabase/functions/platform/index.ts`.
- Database changes go in a new file under `supabase/migrations/` (never edit applied ones). Booking rules live in SQL functions (`quote_stay`, `is_available`, `create_hold`, `mark_payment_paid`); clients cannot execute them, only the service role.
- Money: platform never holds host funds. All payment code goes through the `PaymentProvider` adapter in `lib/payments.ts`.
- The AI agent (`lib/agent.ts`, Gemini by default via AI_PROVIDER, Claude optional) must only state facts returned by its tools. Keep the system prompt rules intact when editing.
- Supabase project ref: `nfosgpzhirmwscilugbo`.
