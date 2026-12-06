import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BedDouble, Bath, Check, ChevronLeft, Clock, Images, MessageCircle, ShieldCheck, Users, X,
} from "lucide-react";
import AvailabilityCalendar from "../../components/AvailabilityCalendar";
import MapView from "../../components/MapView";
import { callPlatform, rm } from "../../lib/supabase";
import { fmtDay, getListing, nightsBetween, overlaps, quote, type ListingDetail } from "../../lib/public";
import { waLink } from "../../lib/brand";

export default function Stay() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [l, setL] = useState<ListingDetail | null | undefined>(undefined);
  const [checkIn, setCheckIn] = useState(params.get("in") ?? "");
  const [checkOut, setCheckOut] = useState(params.get("out") ?? "");
  const [guests, setGuests] = useState(Number(params.get("guests") ?? "2") || 2);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [gallery, setGallery] = useState(false);

  useEffect(() => { getListing(id!).then(setL).catch(() => setL(null)); }, [id]);
  useEffect(() => { if (l && guests > l.max_guests) setGuests(l.max_guests); }, [l, guests]);

  const datesOk = Boolean(l && checkIn && checkOut && checkOut > checkIn);
  const nights = datesOk ? nightsBetween(checkIn, checkOut) : 0;
  const clash = datesOk && l ? overlaps(checkIn, checkOut, l.unavailable) : false;
  const tooShort = datesOk && l ? nights < l.min_nights : false;
  const q = datesOk && l && !clash ? quote(l, checkIn, checkOut) : null;
  const point = useMemo(() => (l?.latitude != null && l?.longitude != null
    ? [{ id: l.id, lat: l.latitude, lng: l.longitude, label: l.area }] : []), [l]);

  if (l === undefined) return <div className="mx-auto max-w-6xl p-8"><div className="h-96 animate-pulse rounded-3xl bg-stone-200" /></div>;
  if (l === null) return (
    <div className="mx-auto max-w-xl p-12 text-center">
      <p className="text-xl font-bold text-ink">This homestay isn't available</p>
      <Link to="/search" className="btn-primary mt-6">Browse homestays</Link>
    </div>
  );

  const wa = waLink(
    `Hi! I'd like to book ${l.name} (${l.area})` +
    (datesOk ? ` from ${fmtDay(checkIn)} to ${fmtDay(checkOut)}` : "") + ` for ${guests} guest${guests > 1 ? "s" : ""}.`,
  );

  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!l || !datesOk || clash || tooShort) return;
    setBusy(true); setErr(null);
    try {
      const res = await callPlatform<{ payment_id: string }>("web-book", {
        listing_id: l.id, check_in: checkIn, check_out: checkOut, guests, name, phone,
      });
      nav(`/pay/${res.payment_id}`);
    } catch (e) {
      setErr((e as Error).message);
      getListing(l.id).then((x) => x && setL(x)); // refresh calendar in case dates were taken
    } finally {
      setBusy(false);
    }
  }

  const photos = l.photos;
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 md:px-8">
      <button onClick={() => nav(-1)} className="mb-4 flex items-center gap-1 text-sm font-semibold text-ink"><ChevronLeft size={16} />Back</button>
      <h1 className="text-2xl font-bold text-ink md:text-3xl">{l.name}</h1>
      <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-stone-600">
        <span>{l.area}{l.state && l.state !== l.area ? `, ${l.state}` : ""}</span>
        {l.licence_verified && <span className="flex items-center gap-1 font-semibold text-brand-700"><ShieldCheck size={15} />Licence verified</span>}
      </div>

      {/* Gallery: adapts to how many photos the host uploaded */}
      {(() => {
        const n = Math.min(photos.length, 5);
        const side = n >= 5 ? photos.slice(1, 5) : n >= 3 ? photos.slice(1, 3) : [];
        return (
          <div className={`relative mt-5 grid h-[260px] gap-2 overflow-hidden rounded-3xl md:h-[420px] ${side.length ? "md:grid-cols-2" : ""}`}>
            <button onClick={() => setGallery(true)} className="bg-stone-200 bg-cover bg-center hover:brightness-95"
              style={photos[0] ? { backgroundImage: `url(${photos[0].url})` } : undefined} aria-label={photos[0]?.caption ?? "Photo"} />
            {side.length > 0 && (
              <div className={`hidden gap-2 md:grid ${side.length === 4 ? "grid-cols-2 grid-rows-2" : "grid-rows-2"}`}>
                {side.map((p, i) => (
                  <button key={i} onClick={() => setGallery(true)} className="bg-stone-200 bg-cover bg-center hover:brightness-95"
                    style={{ backgroundImage: `url(${p.url})` }} aria-label={p.caption ?? "Photo"} />
                ))}
              </div>
            )}
            {photos.length > 1 && (
              <button onClick={() => setGallery(true)} className="absolute bottom-4 right-4 flex items-center gap-2 rounded-lg border border-ink bg-white px-3 py-1.5 text-sm font-semibold text-ink">
                <Images size={16} />Show all {photos.length} photos
              </button>
            )}
          </div>
        );
      })()}

      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-8">
          <div className="flex flex-wrap gap-x-6 gap-y-2 border-b border-stone-200 pb-6 text-ink">
            <span className="flex items-center gap-2"><BedDouble size={18} />{l.bedrooms} bedroom{l.bedrooms === 1 ? "" : "s"}</span>
            <span className="flex items-center gap-2"><Bath size={18} />{l.bathrooms} bathroom{l.bathrooms === 1 ? "" : "s"}</span>
            <span className="flex items-center gap-2"><Users size={18} />Up to {l.max_guests} guests</span>
            <span className="flex items-center gap-2"><Clock size={18} />Check-in {l.check_in_time} · out {l.check_out_time}</span>
          </div>
          <div className="border-b border-stone-200 pb-6">
            <p className="text-sm text-stone-500">Hosted by <b className="text-ink">{l.host_name}</b></p>
            {l.description && <p className="mt-3 whitespace-pre-line leading-relaxed text-stone-700">{l.description}</p>}
          </div>
          {l.features.length > 0 && (
            <div className="border-b border-stone-200 pb-6">
              <h2 className="mb-4 text-xl font-bold text-ink">What this place offers</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {l.features.map((f) => <li key={f} className="flex items-center gap-3 capitalize text-stone-700"><Check size={18} className="text-brand-600" />{f}</li>)}
              </ul>
            </div>
          )}
          <div className="border-b border-stone-200 pb-6">
            <h2 className="mb-1 text-xl font-bold text-ink">{datesOk ? `${nights} night${nights > 1 ? "s" : ""} in ${l.area}` : "Select your dates"}</h2>
            <p className="mb-4 text-sm text-stone-500">
              {datesOk ? `${fmtDay(checkIn)} – ${fmtDay(checkOut)}` : `Minimum ${l.min_nights} night${l.min_nights > 1 ? "s" : ""}. Crossed-out days are booked.`}
            </p>
            <AvailabilityCalendar unavailable={l.unavailable} checkIn={checkIn} checkOut={checkOut} minNights={l.min_nights}
              onChange={(a, b) => { setCheckIn(a); setCheckOut(b); setErr(null); }} />
          </div>
          {l.house_rules && (
            <div className="border-b border-stone-200 pb-6">
              <h2 className="mb-2 text-xl font-bold text-ink">House rules</h2>
              <p className="whitespace-pre-line text-stone-700">{l.house_rules}</p>
            </div>
          )}
          {point.length > 0 && (
            <div>
              <h2 className="mb-1 text-xl font-bold text-ink">Where you'll be</h2>
              <p className="mb-4 text-sm text-stone-500">The exact address is sent after you pay.</p>
              <div className="h-[320px]"><MapView points={point} zoom={12} /></div>
            </div>
          )}
        </div>

        {/* Booking card */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <form onSubmit={book} className="rounded-3xl border border-stone-200 p-6 shadow-xl">
            <p className="text-xl text-ink">
              {q ? <><b>{rm(q.total)}</b> <span className="text-base text-stone-500">total</span></>
                 : <><b>{rm(l.base_price)}</b> <span className="text-base text-stone-500">/ night</span></>}
            </p>
            <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-stone-300">
              <div className="border-b border-r border-stone-300 p-3">
                <p className="text-[11px] font-bold uppercase text-ink">Check in</p>
                <p className="text-sm text-stone-600">{checkIn ? fmtDay(checkIn) : "Add date"}</p>
              </div>
              <div className="border-b border-stone-300 p-3">
                <p className="text-[11px] font-bold uppercase text-ink">Check out</p>
                <p className="text-sm text-stone-600">{checkOut ? fmtDay(checkOut) : "Add date"}</p>
              </div>
              <label className="col-span-2 p-3">
                <span className="text-[11px] font-bold uppercase text-ink">Guests</span>
                <select className="block w-full bg-transparent text-sm text-stone-600 outline-none" value={guests} onChange={(e) => setGuests(Number(e.target.value))}>
                  {Array.from({ length: l.max_guests }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} guest{n > 1 ? "s" : ""}</option>)}
                </select>
              </label>
            </div>

            {clash && <p className="mt-3 text-sm text-red-600">Some of those nights are booked. Pick other dates.</p>}
            {tooShort && <p className="mt-3 text-sm text-red-600">Minimum stay is {l.min_nights} nights.</p>}

            {q && !tooShort && (
              <div className="mt-4 space-y-2 text-sm text-stone-700">
                {q.weekday > 0 && <div className="flex justify-between"><span>{rm(l.base_price)} × {q.weekday} weeknight{q.weekday > 1 ? "s" : ""}</span><span>{rm(q.weekday * Number(l.base_price))}</span></div>}
                {q.weekend > 0 && <div className="flex justify-between"><span>{rm(l.weekend_price ?? l.base_price)} × {q.weekend} Fri/Sat night{q.weekend > 1 ? "s" : ""}</span><span>{rm(q.weekend * Number(l.weekend_price ?? l.base_price))}</span></div>}
                {q.cleaning > 0 && <div className="flex justify-between"><span>Cleaning fee</span><span>{rm(q.cleaning)}</span></div>}
                <div className="flex justify-between border-t border-stone-200 pt-2 font-bold text-ink"><span>Total</span><span>{rm(q.total)}</span></div>
              </div>
            )}

            {q && !tooShort ? (
              <div className="mt-4 space-y-3">
                <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
                <input className="input" placeholder="WhatsApp number, e.g. 012-345 6789" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                <button className="btn-primary w-full py-3 text-base" disabled={busy}>{busy ? "Holding your dates…" : "Reserve and pay"}</button>
                <p className="text-center text-xs text-stone-500">Dates are held for 15 minutes while you pay. Your phone number is used to send booking details.</p>
              </div>
            ) : (
              <p className="mt-4 text-center text-sm text-stone-500">Pick check-in and check-out on the calendar to see the price.</p>
            )}
            {err && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

            {wa && (
              <a href={wa} target="_blank" rel="noreferrer"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-stone-300 py-3 text-sm font-semibold text-ink hover:bg-stone-50">
                <MessageCircle size={18} className="text-[#25D366]" />Ask or book on WhatsApp
              </a>
            )}
          </form>
        </aside>
      </div>

      {gallery && (
        <div className="fixed inset-0 z-[2000] overflow-y-auto bg-white">
          <div className="sticky top-0 flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3">
            <p className="font-semibold text-ink">{l.name}</p>
            <button onClick={() => setGallery(false)} className="rounded-full p-2 hover:bg-stone-100" aria-label="Close photos"><X size={20} /></button>
          </div>
          <div className="mx-auto max-w-3xl space-y-4 p-4">
            {photos.map((p, i) => (
              <figure key={i}>
                <img src={p.url} alt={p.caption ?? `Photo ${i + 1}`} className="w-full rounded-2xl" loading="lazy" />
                {p.caption && <figcaption className="mt-1 text-sm text-stone-500">{p.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
