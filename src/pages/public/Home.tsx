import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, CreditCard, MessageCircle, ShieldCheck } from "lucide-react";
import SearchBar, { searchQuery } from "../../components/SearchBar";
import ListingCard from "../../components/ListingCard";
import { searchListings, type PublicListing } from "../../lib/public";
import { BRAND, waLink } from "../../lib/brand";

export default function Home() {
  const [rows, setRows] = useState<PublicListing[] | null>(null);
  useEffect(() => { searchListings({}).then(setRows).catch(() => setRows([])); }, []);

  const areas = useMemo(() => {
    const m = new Map<string, number>();
    (rows ?? []).forEach((l) => m.set(l.area, (m.get(l.area) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [rows]);
  const wa = waLink("Hi! I'm looking for a homestay.");

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-[#0e2a2b] via-[#123b3a] to-[#178a5c]">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#7fe0ae]/20 blur-3xl" />
        <div className="mx-auto max-w-7xl px-4 pb-16 pt-14 md:px-8 md:pb-24 md:pt-20">
          <p className="mb-3 text-sm font-semibold text-[#7fe0ae]">Homestays across Malaysia</p>
          <h1 className="max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight text-white md:text-6xl">
            Find your homestay. Book it in one chat.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-[#cfe2dd]">
            Real photos, live availability and prices for your dates. Book here or on WhatsApp, pay with FPX or DuitNow.
          </p>
          <div className="mt-8"><SearchBar /></div>
          {areas.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              {areas.map(([a]) => (
                <Link key={a} to={`/search?${searchQuery({ area: a })}`}
                  className="rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-sm font-medium text-white hover:bg-white/20">{a}</Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 md:px-8">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="text-2xl font-bold text-ink">Homestays to book now</h2>
          <Link to="/search" className="text-sm font-semibold text-ink underline">Show all</Link>
        </div>
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows === null && Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="animate-pulse"><div className="aspect-[4/3] rounded-2xl bg-stone-200" /><div className="mt-3 h-4 w-2/3 rounded bg-stone-200" /></div>
          ))}
          {rows?.slice(0, 8).map((l) => <ListingCard key={l.listing_id} l={l} />)}
          {rows?.length === 0 && <p className="text-stone-500">New homestays are being added. Check back soon.</p>}
        </div>
      </section>

      <section className="bg-stone-50">
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-8">
          <h2 className="mb-8 text-2xl font-bold text-ink">How booking works</h2>
          <div className="grid gap-6 md:grid-cols-4">
            {[
              { icon: MessageCircle, t: "Search or chat", d: "Browse here, or message us on WhatsApp in English or BM." },
              { icon: CalendarCheck, t: "See live dates", d: "Only homestays free for your dates are shown, with the full price." },
              { icon: CreditCard, t: "Pay securely", d: "Your dates are held for 15 minutes while you pay by FPX, DuitNow or card." },
              { icon: ShieldCheck, t: "Get your details", d: "Address, check-in time and host contact arrive as soon as you pay." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="rounded-2xl bg-white p-6">
                <Icon className="mb-4 text-brand-600" size={28} />
                <p className="font-semibold text-ink">{t}</p>
                <p className="mt-1 text-sm text-stone-600">{d}</p>
              </div>
            ))}
          </div>
          {wa && (
            <a href={wa} target="_blank" rel="noreferrer" className="btn-primary mt-8 inline-flex px-6 py-3 text-base">
              <MessageCircle size={18} />Chat with us on WhatsApp
            </a>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 md:px-8">
        <div className="grid items-center gap-8 rounded-3xl bg-[#0e2a2b] p-8 text-white md:grid-cols-[1.4fr_1fr] md:p-12">
          <div>
            <h2 className="text-3xl font-bold">Own a homestay? List it with {BRAND.name}.</h2>
            <p className="mt-3 text-[#cfe2dd]">Free to list. Our assistant answers guests 24/7 and payments go straight to you. You only pay a commission on confirmed bookings.</p>
          </div>
          <div className="md:text-right"><Link to="/host" className="inline-flex rounded-full bg-[#7fe0ae] px-6 py-3 font-semibold text-[#0e2a2b] hover:bg-white">Become a host</Link></div>
        </div>
      </section>
    </div>
  );
}
