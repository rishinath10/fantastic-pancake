import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, fromISO, overlaps, toISO, today } from "../lib/public";

interface Props {
  unavailable: { start: string; end: string }[];
  checkIn: string;
  checkOut: string;
  minNights: number;
  onChange: (checkIn: string, checkOut: string) => void;
}

/** Two-month calendar: booked nights are struck through; tap check-in, then check-out. */
export default function AvailabilityCalendar({ unavailable, checkIn, checkOut, minNights, onChange }: Props) {
  const start = checkIn ? fromISO(checkIn) : new Date();
  const [month, setMonth] = useState(new Date(start.getFullYear(), start.getMonth(), 1));
  const t = today();

  const nightTaken = (d: string) => unavailable.some((r) => d >= r.start && d < r.end);

  function pick(d: string) {
    if (!checkIn || checkOut || d <= checkIn) { onChange(d, ""); return; }
    if (overlaps(checkIn, d, unavailable)) { onChange(d, ""); return; }
    const nights = Math.round((fromISO(d).getTime() - fromISO(checkIn).getTime()) / 86_400_000);
    onChange(checkIn, nights < minNights ? addDays(checkIn, minNights) : d);
  }

  function renderMonth(m: Date) {
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday first
    const cells: (string | null)[] = [...Array(lead).fill(null)];
    for (let i = 1; i <= days; i++) cells.push(toISO(new Date(m.getFullYear(), m.getMonth(), i)));
    return (
      <div className="min-w-0">
        <p className="mb-3 text-center text-sm font-semibold text-ink">{first.toLocaleDateString("en-MY", { month: "long", year: "numeric" })}</p>
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-stone-500">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="py-1">{d}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
          {cells.map((d, i) => {
            if (!d) return <span key={i} />;
            const past = d < t;
            const taken = nightTaken(d);
            // A taken night can still be a check-out day if the previous night is free
            const canCheckout = Boolean(checkIn && !checkOut && d > checkIn && !overlaps(checkIn, d, unavailable));
            const disabled = past || (taken && !canCheckout);
            const isEdge = d === checkIn || d === checkOut;
            const inRange = checkIn && checkOut && d > checkIn && d < checkOut;
            return (
              <button key={i} type="button" disabled={disabled} onClick={() => pick(d)}
                aria-label={`${d}${taken ? ", booked" : ""}`}
                className={`mx-auto grid h-9 w-9 place-items-center rounded-full transition
                  ${isEdge ? "bg-ink font-semibold text-white" : inRange ? "bg-stone-100 text-ink" : ""}
                  ${disabled ? "cursor-not-allowed text-stone-300 line-through" : !isEdge ? "hover:ring-1 hover:ring-ink" : ""}`}>
                {fromISO(d).getDate()}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const canPrev = month > new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  return (
    <div>
      <div className="mb-2 flex justify-between">
        <button type="button" className="rounded-full p-2 hover:bg-stone-100 disabled:opacity-30" disabled={!canPrev}
          onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
        <button type="button" className="rounded-full p-2 hover:bg-stone-100"
          onClick={() => setMonth(next)} aria-label="Next month"><ChevronRight size={18} /></button>
      </div>
      <div className="grid gap-8 sm:grid-cols-2">
        {renderMonth(month)}
        <div className="hidden sm:block">{renderMonth(next)}</div>
      </div>
      {(checkIn || checkOut) && (
        <button type="button" className="mt-3 text-sm font-semibold text-ink underline" onClick={() => onChange("", "")}>Clear dates</button>
      )}
    </div>
  );
}
