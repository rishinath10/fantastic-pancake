// Webhook for the live split-payment gateway. Deploy with verify_jwt = false;
// the provider adapter verifies the gateway's signature.
import { json } from "../lib/env.ts";
import { paymentProvider } from "../lib/payments.ts";
import { confirmPayment } from "../lib/confirm.ts";

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const raw = await req.text();
  const event = await paymentProvider().verifyWebhook(req, raw);
  if (!event) return json({ ignored: true }, 200);
  try {
    const booking = await confirmPayment(event.paymentId, event.providerRef, event.raw);
    return json({ ok: true, booking_status: booking.status });
  } catch (e) {
    console.error(e);
    return json({ error: "Could not process" }, 500);
  }
}
