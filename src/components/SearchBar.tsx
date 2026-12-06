import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { addDays, today } from "../lib/public";

export interface SearchValues { area: string; checkIn: string; checkOut: string; guests: number }

export function searchQuery(v: Partial<SearchValues>) {
  const q = new URLSearchParams();
  if (v.area) q.set("area", v.area);
  if (v.checkIn) q.set("in", v.checkIn);
  if (v.checkOut) q.set("out", v.checkOut);
  if (v.guests && v.guests > 1) q.set("guests", String(v.guests));
  return q.toString();
}

export default function SearchBar({ initial, compact = false }: { initial?: Partial<SearchValues>; compact?: boolean }) {
  const nav = useNavigate();
  const [v, setV] = useState<SearchValues>({
    area: initial?.area ?? "", checkIn: initial?.checkIn ?? "", checkOut: initial?.checkOut ?? "", guests: initial?.guests ?? 2,
  });
  const min = today();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    nav(`/search?${searchQuery(v)}`);
  }

  const field = "flex min-w-0 flex-col px-4 py-2";
  const lbl = "text-[11px] font-bold uppercase tracking-wide text-ink";
  const inp = "w-full bg-transparent text-sm text-stone-700 outline-none placeholder:text-stone-400";
  return (
    <form onSubmit={submit}
      className={`grid w-full grid-cols-2 items-center gap-y-1 rounded-3xl border border-stone-200 bg-white shadow-lg md:flex md:rounded-full md:divide-x md:divide-stone-200 ${compact ? "md:max-w-3xl" : "md:max-w-4xl"}`}>
      <label className={`${field} col-span-2 md:flex-[1.4]`}>
        <span className={lbl}>Where</span>
        <input className={inp} placeholder="Melaka, Port Dickson, Langkawi…" value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })} />
      </label>
      <label className={`${field} md:flex-1`}>
        <span className={lbl}>Check in</span>
        <input className={inp} type="date" min={min} value={v.checkIn}
          onChange={(e) => setV({ ...v, checkIn: e.target.value, checkOut: v.checkOut && v.checkOut > e.target.value ? v.checkOut : e.target.value ? addDays(e.target.value, 1) : "" })} />
      </label>
      <label className={`${field} md:flex-1`}>
        <span className={lbl}>Check out</span>
        <input className={inp} type="date" min={v.checkIn ? addDays(v.checkIn, 1) : min} value={v.checkOut} onChange={(e) => setV({ ...v, checkOut: e.target.value })} />
      </label>
      <label className={`${field} md:w-28 md:flex-none`}>
        <span className={lbl}>Guests</span>
        <input className={inp} type="number" min={1} max={30} value={v.guests} onChange={(e) => setV({ ...v, guests: Math.max(1, Number(e.target.value) || 1) })} />
      </label>
      <div className="flex justify-end p-2 md:pl-2">
        <button className="flex h-12 items-center gap-2 rounded-full bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700" aria-label="Search">
          <Search size={18} /><span className="md:hidden lg:inline">Search</span>
        </button>
      </div>
    </form>
  );
}
