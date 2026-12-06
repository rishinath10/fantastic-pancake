# WhatsApp Homestay Booking Platform (working name)

A marketplace where guests book homestays from many hosts **inside one WhatsApp chat**. An AI assistant searches live availability, sends photos, holds dates and sends a payment link. Payments are split at the gateway: the host gets their share and the platform keeps its commission.

## What's in this repo

| Part | Where | What it does |
|---|---|---|
| Database | `supabase/migrations` | Hosts, listings, photos, blocked dates, guests, chats, bookings, payments. Prices, availability, 15-minute holds and payment confirmation run in Postgres. A database constraint makes double bookings impossible. |
| Booking agent + webhooks | `supabase/functions/platform` | One Edge Function with routes: `whatsapp-webhook`, `simulator-chat`, `mock-pay`, `payment-webhook`, `staff-reply`. The AI (Gemini by default, Claude optional) only quotes prices and dates the database returns. |
| Public website | `src/pages/public` | Airbnb-style site: search with map, listing pages with photo gallery, availability calendar and live price, booking on the site (holds dates, then checkout) or on WhatsApp, Become a host, My bookings. |
| Web app | `src/` | Host dashboard (at `/dashboard`) (listings, photos, blocked dates, bookings), admin (hosts, live chats with take-over, chat simulator) and the checkout page. React + Vite + Tailwind. |
| Demo data | `supabase/seed.sql` | One demo host with 3 listings (Melaka and Port Dickson). |

## Live setup

- Supabase project: `whatsapp-homestay-platform` (`nfosgpzhirmwscilugbo`, Singapore)
- Edge Function URL: `https://nfosgpzhirmwscilugbo.supabase.co/functions/v1/platform/<route>`
- Web app: GitHub Pages, deployed by `.github/workflows/deploy-web.yml` on every push to `main`
  → `https://rishinath10.github.io/fantastic-pancake/`

## First-time setup

1. **Turn on GitHub Pages**: repo Settings → Pages → Source: *GitHub Actions*. Re-run the workflow.
2. **Edge Function secrets** (Supabase dashboard → Edge Functions → Secrets):

   | Secret | Needed for | Value |
   |---|---|---|
   | `GEMINI_API_KEY` | the AI assistant | from aistudio.google.com → Get API key |
   | `APP_URL` | payment links | `https://rishinath10.github.io/fantastic-pancake` |
   | `AI_PROVIDER` | optional | `gemini` (default) or `anthropic` (then set `ANTHROPIC_API_KEY`) |
   | `AI_MODEL` | optional | defaults to `gemini-flash-latest` (or `claude-haiku-5-5` for Anthropic) |
   | `HOLD_MINUTES` | optional | defaults to `15` |
   | `SUPPORT_PHONE` | optional | shown to guests on refunds, digits only |
   | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | live WhatsApp | from Meta (see below) |
   | `PAYMENTS_MODE` | payments | `mock` until a real gateway adapter is added |

3. **Make yourself admin**: sign up in the web app, then run in the Supabase SQL editor:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
4. Open **Chat simulator** and try: *"Hi, homestay Melaka for 6 pax 18 to 20 Dec, ada pool?"*. Click the payment link and press *Pay (test)*; the booking turns confirmed and the confirmation appears in the chat.

## Connecting WhatsApp (Meta Cloud API)

1. In Meta for Developers, create an app with the WhatsApp product and add a business phone number.
2. Set the webhook URL to `https://nfosgpzhirmwscilugbo.supabase.co/functions/v1/platform/whatsapp-webhook`, the verify token to the value of `WHATSAPP_VERIFY_TOKEN`, and subscribe to `messages`.
3. Add the four `WHATSAPP_*` secrets. Requests without a valid Meta signature are rejected.

Note: free-form WhatsApp messages only reach people who messaged the number in the last 24 hours. Host booking alerts should move to an approved *utility template* before launch.

## Going live with split payments

`supabase/functions/platform/lib/payments.ts` defines a `PaymentProvider` interface (`create` and `verifyWebhook`). Only the `mock` provider exists today. To go live:

1. Open a marketplace/split account with the gateway (e.g. Razorpay Curlec or Fiuu) and onboard each host as a linked/sub-merchant account.
2. Store each host's account id in **Admin → Hosts → Gateway account**.
3. Implement the provider (create a split payment: host share to the linked account, commission to the platform; verify webhook signatures), set `PAYMENTS_MODE` to its name and point the gateway webhook at `/platform/payment-webhook`.

## Local development

```bash
npm install
cp .env.example .env
npm run dev            # web app on http://localhost:5173
npm run build          # type-check + production build
```

Edge Function code is Deno; check it with `deno check supabase/functions/platform/index.ts`. Deploy with the Supabase CLI: `supabase functions deploy platform --no-verify-jwt` (admin routes verify the caller's JWT themselves).

## Public website settings

- `VITE_WHATSAPP_NUMBER` in `.env.example` (digits with country code): shows the "Book on WhatsApp" buttons. Leave empty to hide them.
- Brand name and tagline: `src/lib/brand.ts` (name still to be decided).
- Map pins use each listing's coordinates (Dashboard → Listings → Map location).

## Not built yet

- iCal sync with Airbnb / Booking.com (listings already store the iCal links)
- Real gateway adapter and payouts reporting
- Host WhatsApp alerts via approved templates
- Reviews, reminders before check-in, cancellation/refund flow (handed to a human for now)
