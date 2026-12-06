import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays, MapPin, Phone } from "lucide-react";
import { rm, supabase } from "../../lib/supabase";
import { fmtDay } from "../../lib/public";

interface Found {
  ref: string; status: string; check_in: string; check_out: string; nights: number; guests: number; total: number;
  guest_name: string | null; hold_expires_at: string | null; listing_id: string; listing_name: string; area: string;
  photo: string | null; payment_id: string | null; address: string | null; check_in_time: string; check_out_time: string;
  host_name: string | null; host_phone: string | null;
}

const label: Record<string, string> = {
  confirmed: "Confirmed", completed: "Completed", held: "Awaiting payment", expired: "Expired", cancelled: "Cancelled",
};

export default function MyBookings() {
  const [phone, setPhone] = useState("");
  const [ref, setRef] = useState("");
  const [b, setB] = useState<Found | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null); setB(null);
    const { data, error } = await supabase.rpc("guest_lookup", { p_phone: phone, p_ref: ref });
    setBusy(false);
    if (error) return setMsg("Something went wrong. Please try again.");
    if (!data) return setMsg("No booking found with that reference and phone number.");
    setB(data as Found);
  }

  const holdLive = b?.status === "held" && b.hold_expires_at && new Date(b.hold_expires_at) > new Date();
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-bold text-ink">Find my booking</h1>
      <p className="mt-2 text-stone-600">Enter your booking reference (sent to you on WhatsApp or shown after payment) and the phone number you booked with.</p>
      <form onSubmit={find} className="mt-6 space-y-3">
        <input className="input" placeholder="Booking reference, e.g. F1080A55" value={ref} onChange={(e) => setRef(e.target.value)} required />
        <input className="input" placeholder="Phone number, e.g. 012-345 6789" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <button className="btn-primary w-full py-3" disabled={busy}>{busy ? "Searching…" : "Find booking"}</button>
      </form>
      {msg && <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{msg}</p>}

      {b && (
        <div className="mt-8 overflow-hidden rounded-3xl border border-stone-200">
          {b.photo && <div className="h-44 bg-stone-200 bg-cover bg-center" style={{ backgroundImage: `url(${b.photo})` }} />}
          <div className="space-y-4 p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase text-stone-500">Booking {b.ref}</p>
                <Link to={`/stay/${b.listing_id}`} className="text-xl font-bold text-ink hover:underline">{b.listing_name}</Link>
                <p className="text-sm text-stone-500">{b.area}</p>
              </div>
              <span className={`badge ${b.status === "confirmed" ? "bg-brand-100 text-brand-700" : b.status === "held" ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-600"}`}>
                {label[b.status] ?? b.status}
              </span>
            </div>
            <p className="flex items-center gap-2 text-sm text-ink"><CalendarDays size={16} />{fmtDay(b.check_in)} → {fmtDay(b.check_out)} · {b.nights} night{b.nights > 1 ? "s" : ""} · {b.guests} guests</p>
            <p className="text-sm text-stone-600">Check-in from {b.check_in_time}, check-out by {b.check_out_time}</p>
            {b.address && <p className="flex items-start gap-2 text-sm text-ink"><MapPin size={16} className="mt-0.5 shrink-0" />{b.address}</p>}
            {b.host_phone && (
              <p className="flex items-center gap-2 text-sm text-ink"><Phone size={16} />{b.host_name} · <a className="font-semibold underline" href={`https://wa.me/${b.host_phone}`} target="_blank" rel="noreferrer">+{b.host_phone}</a></p>
            )}
            <p className="border-t border-stone-200 pt-4 font-bold text-ink">Total {rm(b.total)}</p>
            {holdLive && b.payment_id && <Link to={`/pay/${b.payment_id}`} className="btn-primary w-full py-3">Pay now to confirm</Link>}
            {b.status === "expired" && <p className="text-sm text-stone-600">This hold expired before payment. <Link to={`/stay/${b.listing_id}`} className="font-semibold underline">Book again</Link></p>}
          </div>
        </div>
      )}
    </div>
  );
}
