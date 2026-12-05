import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { supabase, rm } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import type { Booking } from "../lib/types";

const statusStyle: Record<string, string> = {
  confirmed: "bg-brand-100 text-brand-700",
  held: "bg-amber-100 text-amber-800",
  expired: "bg-stone-100 text-stone-500",
  cancelled: "bg-red-100 text-red-700",
  completed: "bg-sky-100 text-sky-700",
};

export default function Bookings() {
  const { role, host } = useAuth();
  const [rows, setRows] = useState<Booking[]>([]);
  const [filter, setFilter] = useState<"upcoming" | "all">("upcoming");
  const [loading, setLoading] = useState(true);

  async function load() {
    let q = supabase.from("bookings")
      .select("*, listings(name), guest:guests(wa_phone,name)")
      .order("check_in", { ascending: true }).limit(200);
    if (filter === "upcoming") q = q.gte("check_out", new Date().toISOString().slice(0, 10)).in("status", ["held", "confirmed"]);
    const { data } = await q;
    setRows((data as Booking[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    const ch = supabase.channel("bookings").on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const confirmed = rows.filter((b) => b.status === "confirmed");
  const earnings = confirmed.reduce((s, b) => s + Number(role === "admin" ? b.commission_amount : b.host_amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Bookings</h1>
          {host?.status === "pending" && <p className="mt-1 text-sm text-amber-700">Your host profile is awaiting approval. Listings go live once approved.</p>}
        </div>
        <div className="flex gap-2">
          {(["upcoming", "all"] as const).map((f) => (
            <button key={f} className={f === filter ? "btn-primary" : "btn-ghost"} onClick={() => setFilter(f)}>{f === "upcoming" ? "Upcoming" : "All"}</button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card"><p className="label">Confirmed</p><p className="text-3xl font-bold text-ink">{confirmed.length}</p></div>
        <div className="card"><p className="label">Awaiting payment</p><p className="text-3xl font-bold text-ink">{rows.filter((b) => b.status === "held").length}</p></div>
        <div className="card"><p className="label">{role === "admin" ? "Commission" : "Your payout"} (shown)</p><p className="text-3xl font-bold text-brand-700">{rm(earnings)}</p></div>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-stone-50 text-left text-xs uppercase text-stone-500">
            <tr><th className="p-3">Ref</th><th className="p-3">Homestay</th><th className="p-3">Guest</th><th className="p-3">Dates</th><th className="p-3">Total</th><th className="p-3">{role === "admin" ? "Commission" : "You get"}</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className="border-t border-stone-100">
                <td className="p-3 font-mono text-xs">{b.ref}</td>
                <td className="p-3 font-medium">{b.listings?.name}</td>
                <td className="p-3">{b.guest_name ?? b.guest?.name ?? "—"}{b.guest?.wa_phone && <span className="block text-xs text-stone-500">+{b.guest.wa_phone}</span>}</td>
                <td className="p-3 whitespace-nowrap">{format(parseISO(b.check_in), "d MMM")} → {format(parseISO(b.check_out), "d MMM yyyy")}<span className="block text-xs text-stone-500">{b.nights} nights · {b.guests} guests</span></td>
                <td className="p-3">{rm(b.total)}</td>
                <td className="p-3">{rm(role === "admin" ? b.commission_amount : b.host_amount)}</td>
                <td className="p-3"><span className={`badge ${statusStyle[b.status]}`}>{b.status === "held" ? "awaiting payment" : b.status}</span></td>
              </tr>
            ))}
            {!rows.length && !loading && <tr><td colSpan={7} className="p-8 text-center text-stone-500">No bookings yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
