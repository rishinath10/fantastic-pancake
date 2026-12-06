import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Map as MapIcon, List } from "lucide-react";
import SearchBar, { searchQuery } from "../../components/SearchBar";
import ListingCard from "../../components/ListingCard";
import MapView, { type MapPoint } from "../../components/MapView";
import { fmtDay, searchListings, type PublicListing } from "../../lib/public";

export default function Search() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const area = params.get("area") ?? "";
  const checkIn = params.get("in") ?? "";
  const checkOut = params.get("out") ?? "";
  const guests = Number(params.get("guests") ?? "1") || 1;
  const [rows, setRows] = useState<PublicListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  useEffect(() => {
    setRows(null); setError(null);
    searchListings({ area, checkIn, checkOut, guests }).then(setRows).catch((e) => { setError(e.message); setRows([]); });
  }, [area, checkIn, checkOut, guests]);

  const query = searchQuery({ checkIn, checkOut, guests });
  const points = useMemo<MapPoint[]>(() => (rows ?? [])
    .filter((l) => l.latitude != null && l.longitude != null)
    .map((l) => ({ id: l.listing_id, lat: l.latitude!, lng: l.longitude!, label: `RM${Math.round(Number(l.total ?? l.base_price))}` })), [rows]);

  const summary = [area || "Anywhere", checkIn && checkOut ? `${fmtDay(checkIn)} – ${fmtDay(checkOut)}` : "Any dates", `${guests} guest${guests > 1 ? "s" : ""}`].join(" · ");

  return (
    <div>
      <div className="border-b border-stone-200 bg-white px-4 py-4 md:px-8">
        <div className="mx-auto flex max-w-7xl justify-center"><SearchBar key={`${area}|${checkIn}|${checkOut}|${guests}`} compact initial={{ area, checkIn, checkOut, guests }} /></div>
      </div>
      <div className="mx-auto grid max-w-[1600px] lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)]">
        <section className={`px-4 py-6 md:px-8 ${showMap ? "hidden lg:block" : ""}`}>
          <p className="text-sm text-stone-500">{summary}</p>
          <h1 className="mb-6 mt-1 text-xl font-bold text-ink">
            {rows === null ? "Searching…" : `${rows.length} homestay${rows.length === 1 ? "" : "s"}${checkIn && checkOut ? " available" : ""}`}
          </h1>
          {error && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
            {rows === null && Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse"><div className="aspect-[4/3] rounded-2xl bg-stone-200" /><div className="mt-3 h-4 w-2/3 rounded bg-stone-200" /></div>
            ))}
            {rows?.map((l) => <ListingCard key={l.listing_id} l={l} query={query} active={hover === l.listing_id} onHover={setHover} />)}
          </div>
          {rows?.length === 0 && !error && (
            <div className="rounded-2xl bg-stone-50 p-8 text-center">
              <p className="font-semibold text-ink">No homestays match your search</p>
              <p className="mt-1 text-sm text-stone-500">Try other dates, fewer guests or a nearby area.</p>
            </div>
          )}
        </section>
        <aside className={`${showMap ? "block" : "hidden"} h-[calc(100vh-150px)] p-4 lg:sticky lg:top-[64px] lg:block lg:h-[calc(100vh-64px)]`}>
          <MapView points={points} activeId={hover} onSelect={(id) => nav(`/stay/${id}${query ? `?${query}` : ""}`)} />
        </aside>
      </div>
      <button onClick={() => setShowMap(!showMap)}
        className="fixed bottom-6 left-1/2 z-[1000] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white shadow-lg lg:hidden">
        {showMap ? <><List size={16} />Show list</> : <><MapIcon size={16} />Show map</>}
      </button>
    </div>
  );
}
