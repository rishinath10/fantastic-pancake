import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import { rm } from "../lib/supabase";
import type { PublicListing } from "../lib/public";

export default function ListingCard({ l, query, active, onHover }: {
  l: PublicListing; query?: string; active?: boolean; onHover?: (id: string | null) => void;
}) {
  const photos = l.photos.length ? l.photos : [""];
  return (
    <Link to={`/stay/${l.listing_id}${query ? `?${query}` : ""}`}
      onMouseEnter={() => onHover?.(l.listing_id)} onMouseLeave={() => onHover?.(null)}
      className={`group block rounded-2xl transition ${active ? "ring-2 ring-brand-500 ring-offset-4" : ""}`}>
      <div className="relative flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto rounded-2xl bg-stone-200 [scrollbar-width:none]">
        {photos.map((p, i) => (
          <div key={i} className="h-full w-full flex-none snap-start bg-stone-200 bg-cover bg-center" style={p ? { backgroundImage: `url(${p})` } : undefined} />
        ))}
        {l.photos.length > 1 && <span className="absolute bottom-2 right-2 rounded-full bg-black/50 px-2 py-0.5 text-xs text-white">1 / {l.photos.length}</span>}
        {l.licence_verified && (
          <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-2 py-1 text-xs font-semibold text-brand-700">
            <ShieldCheck size={13} />Licensed
          </span>
        )}
      </div>
      <div className="mt-3 space-y-0.5">
        <div className="flex items-start justify-between gap-2">
          <p className="font-semibold text-ink">{l.name}</p>
        </div>
        <p className="text-sm text-stone-500">{l.area}{l.state && l.state !== l.area ? `, ${l.state}` : ""}</p>
        <p className="text-sm text-stone-500">{l.bedrooms} bedroom{l.bedrooms === 1 ? "" : "s"} · up to {l.max_guests} guests</p>
        <p className="pt-1 text-sm text-ink">
          {l.total != null
            ? <><b>{rm(l.total)}</b> <span className="text-stone-500">total for {l.nights} night{l.nights === 1 ? "" : "s"}</span></>
            : <><b>{rm(l.base_price)}</b> <span className="text-stone-500">/ night</span></>}
        </p>
      </div>
    </Link>
  );
}
