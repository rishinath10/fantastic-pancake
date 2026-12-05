// What happens after a payment succeeds: confirm the booking, message the guest, alert the host.
import { db, type Conversation, type Guest } from "./db.ts";
import { deliver } from "./chat.ts";
import { env } from "./env.ts";
import { sendWhatsApp, whatsappConfigured } from "./whatsapp.ts";

export async function confirmPayment(paymentId: string, providerRef?: string, raw?: unknown) {
  const { data: booking, error } = await db.rpc("mark_payment_paid", {
    p_payment: paymentId, p_provider_ref: providerRef ?? null, p_raw: raw ?? null,
  });
  if (error) throw error;

  const { data: full } = await db.from("bookings")
    .select("*, listings(name,address,check_in_time,check_out_time,house_rules,host_id,hosts(id,business_name,contact_name,phone)), guests(*), conversations(*)")
    .eq("id", booking.id).single();
  if (!full) return booking;

  const listing = (full as any).listings;
  const host = listing?.hosts;
  const guest = (full as any).guests as Guest;
  const conversation = (full as any).conversations as Conversation | null;

  // Already notified? (webhooks can repeat)
  const { count } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("booking_id", booking.id);
  if (count) return booking;

  if (booking.status === "confirmed") {
    if (conversation) {
      await deliver(conversation, guest, [{
        type: "text",
        text: `✅ Payment received. Booking ${full.ref} is confirmed!\n\n🏡 ${listing.name}\n📍 ${listing.address ?? "Address will be shared by your host"}\n📅 ${full.check_in} → ${full.check_out}\n🕒 Check-in from ${listing.check_in_time}, check-out by ${listing.check_out_time}\n👥 ${full.guests} guests\n\nHost: ${host?.contact_name ?? host?.business_name}, +${host?.phone}${listing.house_rules ? `\n\nHouse rules: ${listing.house_rules}` : ""}\n\nSee you soon! Reply here if you need anything.`,
      }], "system");
    }
    const body = `New booking ${full.ref}: ${listing.name}, ${full.check_in} → ${full.check_out}, ${full.guests} guests. Guest: ${full.guest_name ?? guest.name} (+${guest.wa_phone}). You receive RM${Number(full.host_amount).toFixed(2)}.`;
    let status = "skipped";
    let err: string | null = null;
    if (whatsappConfigured() && host?.phone) {
      // Note: free-form messages only reach hosts who messaged this number in the last 24h.
      // For production, send an approved utility template instead.
      try { await sendWhatsApp(host.phone, { type: "text", text: body }); status = "sent"; }
      catch (e) { status = "failed"; err = String(e).slice(0, 500); }
    }
    await db.from("notifications").insert({ host_id: host?.id, booking_id: booking.id, recipient: host?.phone, body, status, error: err });
  } else if (booking.status === "cancelled") {
    if (conversation) {
      await deliver(conversation, guest, [{
        type: "text",
        text: `We received your payment for ${full.ref}, but the hold had expired and those dates were taken in the meantime. Sorry! Our team will refund you in full and can help you find another stay.${env.supportPhone ? ` Support: +${env.supportPhone}` : ""}`,
      }], "system");
      await db.from("conversations").update({ mode: "human", handover_reason: `Refund needed for ${full.ref}` }).eq("id", conversation.id);
    }
    await db.from("notifications").insert({ host_id: host?.id, booking_id: booking.id, body: `Refund needed: ${full.ref} paid after hold expired`, status: "queued" });
  }
  return booking;
}
