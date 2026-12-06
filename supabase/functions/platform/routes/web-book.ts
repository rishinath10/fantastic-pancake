// Booking from the public website: hold the dates and create a split payment, then the
// guest is sent to the checkout page. No sign-in; the guest is identified by phone number.
import { corsHeaders, env, json } from "../lib/env.ts";
import { db } from "../lib/db.ts";
import { paymentProvider } from "../lib/payments.ts";

const ERRORS: Record<string, string> = {
  dates_taken: "Sorry, those dates were just booked. Please pick other dates.",
  listing_not_available: "This homestay can't be booked right now.",
  too_many_guests: "Too many guests for this homestay.",
  below_min_nights: "Your stay is shorter than this homestay's minimum nights.",
  date_in_past: "Check-in can't be in the past.",
};

const isDate = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));

function normalisePhone(raw: string): string {
  const d = raw.replace(/\D/g, "");
  return d.startsWith("0") ? `6${d}` : d;
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = await req.json().catch(() => ({}));
  const { listing_id, check_in, check_out } = body;
  const guests = Number(body.guests);
  const name = String(body.name ?? "").trim().slice(0, 80);
  const phone = normalisePhone(String(body.phone ?? ""));

  if (typeof listing_id !== "string" || !/^[0-9a-f-]{36}$/i.test(listing_id)) return json({ error: "Choose a homestay" }, 400);
  if (!isDate(check_in) || !isDate(check_out) || check_out <= check_in) return json({ error: "Choose your check-in and check-out dates" }, 400);
  if (!Number.isInteger(guests) || guests < 1 || guests > 50) return json({ error: "Enter the number of guests" }, 400);
  if (name.length < 2) return json({ error: "Enter your name" }, 400);
  if (phone.length < 10 || phone.length > 15) return json({ error: "Enter a valid WhatsApp number" }, 400);

  // Guest by phone (same record WhatsApp uses, so bookings show in one place)
  let { data: guest } = await db.from("guests").select("id,name").eq("wa_phone", phone).maybeSingle();
  if (!guest) {
    const { data, error } = await db.from("guests").insert({ wa_phone: phone, name }).select("id,name").single();
    if (error) return json({ error: "Could not save your details" }, 500);
    guest = data;
  } else if (!guest.name) {
    await db.from("guests").update({ name }).eq("id", guest.id);
  }

  // Stop one phone number from holding many calendars at once
  await db.rpc("expire_holds");
  const { count } = await db.from("bookings").select("id", { count: "exact", head: true })
    .eq("guest_id", guest!.id).eq("status", "held");
  if ((count ?? 0) >= 2) {
    return json({ error: "You already have bookings waiting for payment. Pay or wait 15 minutes for them to expire." }, 429);
  }

  const { data: booking, error } = await db.rpc("create_hold", {
    p_listing: listing_id, p_in: check_in, p_out: check_out, p_guests: guests,
    p_guest: guest!.id, p_conversation: null, p_guest_name: name, p_hold_minutes: env.holdMinutes,
  });
  if (error) {
    const key = Object.keys(ERRORS).find((k) => error.message.includes(k));
    return json({ error: key ? ERRORS[key] : "Could not hold these dates. Please try again." }, 409);
  }

  const { data: listing } = await db.from("listings").select("hosts(gateway_account_id)").eq("id", listing_id).single();
  const pay = await paymentProvider().create(booking, (listing as any)?.hosts?.gateway_account_id ?? null);
  return json({ payment_id: pay.paymentId, checkout_url: pay.checkoutUrl, booking_ref: booking.ref, hold_minutes: env.holdMinutes });
}
