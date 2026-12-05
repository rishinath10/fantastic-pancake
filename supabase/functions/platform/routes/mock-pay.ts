// Test-mode checkout: marks a mock payment as paid. Disabled unless PAYMENTS_MODE=mock.
import { corsHeaders, env, json } from "../lib/env.ts";
import { db } from "../lib/db.ts";
import { confirmPayment } from "../lib/confirm.ts";

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (env.paymentsMode !== "mock") return json({ error: "Test payments are disabled" }, 403);

  const { payment_id } = await req.json().catch(() => ({}));
  if (typeof payment_id !== "string" || !/^[0-9a-f-]{36}$/i.test(payment_id)) return json({ error: "Bad payment id" }, 400);

  const { data: payment } = await db.from("payments").select("id,provider,status").eq("id", payment_id).maybeSingle();
  if (!payment || payment.provider !== "mock") return json({ error: "Payment not found" }, 404);
  if (!["created", "expired", "paid"].includes(payment.status)) return json({ error: `Payment is ${payment.status}` }, 409);

  try {
    const booking = await confirmPayment(payment_id, `MOCK-${Date.now()}`, { test: true });
    return json({ booking_status: booking.status, booking_ref: booking.ref });
  } catch (e) {
    console.error(e);
    return json({ error: "Could not confirm payment" }, 500);
  }
}
