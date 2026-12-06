import { Link } from "react-router-dom";
import { BadgePercent, Bot, CalendarSync, CircleDollarSign, ShieldCheck, Smartphone } from "lucide-react";
import { BRAND } from "../../lib/brand";
import { useAuth } from "../../lib/auth";

const benefits = [
  { icon: BadgePercent, t: "Free to list", d: "No setup or monthly fees. You pay a commission only when a booking is confirmed." },
  { icon: Bot, t: "Replies 24/7", d: "Our assistant answers guests on WhatsApp in English and BM, sends your photos and quotes exact prices." },
  { icon: CircleDollarSign, t: "Paid at source", d: "Each payment is split by the payment gateway, so your share goes straight to your account." },
  { icon: CalendarSync, t: "No double bookings", d: "Dates are held while guests pay, and you can block dates or link your Airbnb / Booking.com calendar." },
  { icon: Smartphone, t: "Instant alerts", d: "Get every new booking with the guest's name, dates and your payout." },
  { icon: ShieldCheck, t: "Licensed-only badge", d: "Verified council licences are shown to guests, building trust as new rules come in." },
];

const steps = [
  "Create your host account and profile",
  "Add your homestay: photos, rooms, prices and house rules",
  "We review and approve your listing",
  "Guests find you on the website and WhatsApp, and book",
];

export default function BecomeHost() {
  const { session } = useAuth();
  const cta = session ? "/dashboard" : "/login?mode=signup";
  return (
    <div>
      <section className="bg-[#0e2a2b] text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:px-8 md:py-24">
          <div>
            <p className="mb-3 text-sm font-semibold text-[#7fe0ae]">For homestay owners</p>
            <h1 className="text-4xl font-bold leading-[1.05] md:text-5xl">Let guests book you while you sleep.</h1>
            <p className="mt-4 text-lg text-[#cfe2dd]">
              List your homestay on {BRAND.name}. Guests book through our website and an AI assistant on WhatsApp, and payments go straight to you.
            </p>
            <Link to={cta} className="mt-8 inline-flex rounded-full bg-[#7fe0ae] px-6 py-3 font-semibold text-[#0e2a2b] hover:bg-white">
              {session ? "Go to your dashboard" : "Start listing, it's free"}
            </Link>
          </div>
          <div className="rounded-3xl bg-white/5 p-6 ring-1 ring-white/10">
            <p className="text-sm text-[#cfe2dd]">Example booking</p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between"><span>Guest pays (2 nights)</span><b>RM600.00</b></div>
              <div className="flex justify-between text-[#cfe2dd]"><span>Platform commission (10%)</span><span>− RM60.00</span></div>
              <div className="flex justify-between border-t border-white/15 pt-3 text-lg"><span>You receive</span><b className="text-[#7fe0ae]">RM540.00</b></div>
            </div>
            <p className="mt-4 text-xs text-[#9db9b3]">Commission rates are agreed per host. Example only.</p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 md:px-8">
        <h2 className="mb-8 text-2xl font-bold text-ink">Why hosts list with us</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map(({ icon: Icon, t, d }) => (
            <div key={t} className="rounded-2xl border border-stone-200 p-6">
              <Icon className="mb-4 text-brand-600" size={28} />
              <p className="font-semibold text-ink">{t}</p>
              <p className="mt-1 text-sm text-stone-600">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-stone-50">
        <div className="mx-auto max-w-7xl px-4 py-16 md:px-8">
          <h2 className="mb-8 text-2xl font-bold text-ink">How to get started</h2>
          <ol className="grid gap-4 md:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s} className="rounded-2xl bg-white p-6">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
                <p className="mt-4 font-medium text-ink">{s}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-sm text-stone-600">You'll need your council (PBT) short-term rental licence or proof of application, and your SSM details if registered.</p>
          <Link to={cta} className="btn-primary mt-6 px-6 py-3 text-base">{session ? "Go to your dashboard" : "Create a host account"}</Link>
        </div>
      </section>
    </div>
  );
}
