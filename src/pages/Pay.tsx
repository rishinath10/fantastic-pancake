import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { CheckCircle2, Clock, CreditCard } from "lucide-react";
import { callPlatform, rm, supabase } from "../lib/supabase";

interface PaymentInfo {
  id: string; amount: number; status: string; provider: string; booking_ref: string; booking_status: string;
  guest_name: string | null; check_in: string; check_out: string; nights: number; guests: number;
  hold_expires_at: string | null; listing_name: string; area: string; host_amount?: number; platform_amount?: number;
  listing_id: string; check_in_time: string; check_out_time: string;
  address: string | null; host_name: string | null; host_phone: string | null;
}

export default function Pay() {
  const { id } = useParams();
  const [p, setP] = useState<PaymentInfo | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "paying" | "done" | "error">("loading");
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    const { data, error } = await supabase.rpc("get_payment_public", { p_id: id });
    if (error || !data) { setState("error"); setErr("Payment link not found."); return; }
    setP(data as PaymentInfo);
    setState((data as PaymentInfo).status === "paid" ? "done" : "ready");
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [id]);

  async function pay() {
    setState("paying"); setErr(null);
    try { await callPlatform("mock-pay", { payment_id: id }); await load(); }
    catch (e) { setErr((e as Error).message); setState("ready"); }
  }

  const expired = p?.hold_expires_at && new Date(p.hold_expires_at) < new Date() && p.status !== "paid";

  return (
    <div className="grid min-h-screen place-items-center bg-stone-100 p-4">
      <div className="card w-full max-w-md space-y-5">
        {state === "loading" && <p className="text-center text-stone-500">Loading…</p>}
        {state === "error" && <p className="text-center text-red-600">{err}</p>}
        {p && <>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Booking {p.booking_ref}</p>
            <h1 className="text-xl font-bold text-ink">{p.listing_name}</h1>
            <p className="text-sm text-stone-500">{p.area}</p>
          </div>
          <div className="rounded-xl bg-stone-50 p-4 text-sm">
            <p>{format(parseISO(p.check_in), "EEE d MMM")} → {format(parseISO(p.check_out), "EEE d MMM yyyy")}</p>
            <p className="text-stone-500">{p.nights} night{p.nights > 1 ? "s" : ""} · {p.guests} guests{p.guest_name ? ` · ${p.guest_name}` : ""}</p>
            <p className="mt-3 text-2xl font-bold text-ink">{rm(p.amount)}</p>
          </div>

          {state === "done" || p.status === "paid" ? (
            <div className="flex items-start gap-3 rounded-xl bg-brand-50 p-4 text-brand-700">
              <CheckCircle2 className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{p.booking_status === "confirmed" ? "Payment received. You're booked!" : "Payment received"}</p>
                <p className="text-sm">{p.booking_status === "confirmed" ? "Keep your booking reference to look it up anytime under My bookings." : "The hold had expired and the dates were taken. Our team will refund you; check WhatsApp."}</p>
              </div>
            </div>
          ) : null}
          {(state === "done" || p.status === "paid") && p.booking_status === "confirmed" && (
            <div className="space-y-2 rounded-xl border border-stone-200 p-4 text-sm text-ink">
              {p.address && <p><b>Address:</b> {p.address}</p>}
              <p><b>Check-in</b> from {p.check_in_time}, <b>check-out</b> by {p.check_out_time}</p>
              {p.host_phone && <p><b>Host:</b> {p.host_name} · <a className="font-semibold text-brand-700 underline" href={`https://wa.me/${p.host_phone}`} target="_blank" rel="noreferrer">WhatsApp +{p.host_phone}</a></p>}
            </div>
          )}
          {state === "done" || p.status === "paid" ? (
            <Link to="/" className="btn-ghost w-full">Back to homestays</Link>
          ) : (
            <>
              {expired && <p className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800"><Clock size={16} />The 15-minute hold has expired. You can still pay if the dates are free.</p>}
              {p.provider === "mock" && <p className="rounded-lg bg-sky-50 p-3 text-xs text-sky-800">Test mode: no real money moves. In production this page is the payment gateway's FPX / DuitNow / card checkout.</p>}
              <button className="btn-primary w-full py-3" onClick={pay} disabled={state === "paying"}>
                <CreditCard size={18} />{state === "paying" ? "Processing…" : `Pay ${rm(p.amount)} (test)`}
              </button>
              {err && <p className="text-sm text-red-600">{err}</p>}
            </>
          )}
        </>}
      </div>
    </div>
  );
}
