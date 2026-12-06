import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, ShieldCheck } from "lucide-react";
import { supabase, rm } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import type { Listing } from "../lib/types";

type Row = Listing & { listing_photos: { url: string; sort: number }[]; hosts: { business_name: string } | null };

export default function Listings() {
  const { role, host } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    supabase.from("listings").select("*, listing_photos(url,sort), hosts(business_name)").order("created_at")
      .then(({ data }) => setRows((data as Row[]) ?? []));
  }, []);

  const canAdd = role === "admin" || Boolean(host);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-ink">Listings</h1>
        {canAdd && <Link to="/dashboard/listings/new" className="btn-primary"><Plus size={16} />Add homestay</Link>}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((l) => {
          const cover = [...(l.listing_photos ?? [])].sort((a, b) => a.sort - b.sort)[0]?.url;
          return (
            <Link key={l.id} to={`/dashboard/listings/${l.id}`} className="card overflow-hidden p-0 transition hover:shadow-md">
              <div className="h-40 bg-stone-200 bg-cover bg-center" style={cover ? { backgroundImage: `url(${cover})` } : undefined} />
              <div className="space-y-1 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{l.name}</p>
                  <span className={`badge ${l.status === "active" ? "bg-brand-100 text-brand-700" : "bg-stone-100 text-stone-600"}`}>{l.status}</span>
                </div>
                <p className="text-sm text-stone-500">{l.area} · {l.bedrooms} BR · up to {l.max_guests} guests</p>
                <p className="text-sm">From {rm(l.base_price)} / night</p>
                {l.licence_verified && <p className="flex items-center gap-1 text-xs font-semibold text-brand-700"><ShieldCheck size={14} />Licence verified</p>}
                {role === "admin" && <p className="text-xs text-stone-400">{l.hosts?.business_name}</p>}
              </div>
            </Link>
          );
        })}
        {!rows.length && <p className="text-stone-500">No listings yet.</p>}
      </div>
    </div>
  );
}
