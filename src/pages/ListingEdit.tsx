import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Trash2, Upload } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import type { Blocked, Host, Listing, Photo } from "../lib/types";

const empty: Partial<Listing> = {
  name: "", area: "", state: "", address: "", description: "", bedrooms: 2, bathrooms: 1, max_guests: 4,
  features: [], house_rules: "", check_in_time: "15:00", check_out_time: "12:00", base_price: 200,
  weekend_price: null, cleaning_fee: 0, min_nights: 1, licence_no: "", status: "draft", ical_urls: [],
};

export default function ListingEdit() {
  const { id } = useParams();
  const isNew = id === "new";
  const nav = useNavigate();
  const { role, host } = useAuth();
  const isAdmin = role === "admin";
  const [l, setL] = useState<Partial<Listing>>(empty);
  const [features, setFeatures] = useState("");
  const [coords, setCoords] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [blocked, setBlocked] = useState<Blocked[]>([]);
  const [hosts, setHosts] = useState<Host[]>([]);
  const [block, setBlock] = useState({ start_date: "", end_date: "", note: "" });
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadChildren(listingId: string) {
    const [{ data: p }, { data: b }] = await Promise.all([
      supabase.from("listing_photos").select("*").eq("listing_id", listingId).order("sort"),
      supabase.from("blocked_dates").select("*").eq("listing_id", listingId).order("start_date"),
    ]);
    setPhotos((p as Photo[]) ?? []);
    setBlocked((b as Blocked[]) ?? []);
  }

  useEffect(() => {
    if (isAdmin) supabase.from("hosts").select("*").order("business_name").then(({ data }) => setHosts((data as Host[]) ?? []));
    if (isNew) { setL({ ...empty, host_id: host?.id }); return; }
    supabase.from("listings").select("*").eq("id", id).single().then(({ data }) => {
      if (data) {
        const row = data as Listing;
        setL(row);
        setFeatures(row.features.join(", "));
        if (row.latitude != null && row.longitude != null) setCoords(`${row.latitude}, ${row.longitude}`);
      }
    });
    loadChildren(id!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isAdmin]);

  const set = (k: keyof Listing, num = false) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setL({ ...l, [k]: num ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    const row = {
      ...l,
      features: features.split(",").map((f) => f.trim().toLowerCase()).filter(Boolean),
      ical_urls: (l.ical_urls ?? []).filter(Boolean),
    };
    delete (row as any).id; delete (row as any).created_at;
    if (!isAdmin) delete (row as any).licence_verified;
    const res = isNew
      ? await supabase.from("listings").insert(row).select().single()
      : await supabase.from("listings").update(row).eq("id", id).select().single();
    setBusy(false);
    if (res.error) return setMsg(res.error.message);
    setMsg("Saved.");
    if (isNew) nav(`/dashboard/listings/${res.data.id}`, { replace: true });
  }

  async function upload(files: FileList | null) {
    if (!files?.length || isNew) return;
    setBusy(true);
    for (const file of Array.from(files)) {
      const path = `${l.host_id}/${id}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("listing-photos").upload(path, file, { contentType: file.type });
      if (error) { setMsg(error.message); continue; }
      const { data } = supabase.storage.from("listing-photos").getPublicUrl(path);
      await supabase.from("listing_photos").insert({ listing_id: id, url: data.publicUrl, sort: photos.length });
    }
    setBusy(false);
    loadChildren(id!);
  }

  async function removePhoto(p: Photo) {
    await supabase.from("listing_photos").delete().eq("id", p.id);
    const marker = "/listing-photos/";
    const i = p.url.indexOf(marker);
    if (i > -1) await supabase.storage.from("listing-photos").remove([p.url.slice(i + marker.length)]);
    loadChildren(id!);
  }

  async function addBlock(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("blocked_dates").insert({ ...block, listing_id: id, source: "manual" });
    if (error) return setMsg(error.message);
    setBlock({ start_date: "", end_date: "", note: "" });
    loadChildren(id!);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold text-ink">{isNew ? "Add homestay" : l.name}</h1>
      <form onSubmit={save} className="card grid gap-4 sm:grid-cols-2">
        {isAdmin && (
          <div className="sm:col-span-2"><label className="label">Host</label>
            <select className="input" value={l.host_id ?? ""} onChange={set("host_id")} required>
              <option value="">Choose host…</option>
              {hosts.map((h) => <option key={h.id} value={h.id}>{h.business_name}</option>)}
            </select>
          </div>
        )}
        <div><label className="label">Name</label><input className="input" value={l.name ?? ""} onChange={set("name")} required /></div>
        <div><label className="label">Status</label>
          <select className="input" value={l.status} onChange={set("status")}>
            <option value="draft">Draft (hidden)</option><option value="active">Active (bookable)</option><option value="paused">Paused</option>
          </select>
        </div>
        <div><label className="label">Area / town</label><input className="input" placeholder="Melaka" value={l.area ?? ""} onChange={set("area")} required /></div>
        <div><label className="label">State</label><input className="input" value={l.state ?? ""} onChange={set("state")} /></div>
        <div className="sm:col-span-2"><label className="label">Full address (sent to guest after payment)</label><input className="input" value={l.address ?? ""} onChange={set("address")} /></div>
        <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input" rows={3} value={l.description ?? ""} onChange={set("description")} /></div>
        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <div><label className="label">Bedrooms</label><input className="input" type="number" min={0} value={l.bedrooms ?? 0} onChange={set("bedrooms", true)} /></div>
          <div><label className="label">Bathrooms</label><input className="input" type="number" min={0} value={l.bathrooms ?? 0} onChange={set("bathrooms", true)} /></div>
          <div><label className="label">Max guests</label><input className="input" type="number" min={1} value={l.max_guests ?? 1} onChange={set("max_guests", true)} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:grid-cols-4">
          <div><label className="label">Weeknight (RM)</label><input className="input" type="number" min={1} step="0.01" value={l.base_price ?? ""} onChange={set("base_price", true)} required /></div>
          <div><label className="label">Fri & Sat (RM)</label><input className="input" type="number" min={1} step="0.01" placeholder="same" value={l.weekend_price ?? ""} onChange={set("weekend_price", true)} /></div>
          <div><label className="label">Cleaning (RM)</label><input className="input" type="number" min={0} step="0.01" value={l.cleaning_fee ?? 0} onChange={set("cleaning_fee", true)} /></div>
          <div><label className="label">Min nights</label><input className="input" type="number" min={1} value={l.min_nights ?? 1} onChange={set("min_nights", true)} /></div>
        </div>
        <div><label className="label">Check-in from</label><input className="input" value={l.check_in_time ?? ""} onChange={set("check_in_time")} /></div>
        <div><label className="label">Check-out by</label><input className="input" value={l.check_out_time ?? ""} onChange={set("check_out_time")} /></div>
        <div className="sm:col-span-2"><label className="label">Features (comma separated)</label><input className="input" placeholder="pool, bbq, wifi, parking, near beach" value={features} onChange={(e) => setFeatures(e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label">House rules</label><textarea className="input" rows={2} value={l.house_rules ?? ""} onChange={set("house_rules")} /></div>
        <div className="sm:col-span-2">
          <label className="label">Map location (for the website map)</label>
          <input className="input" placeholder="Paste coordinates from Google Maps, e.g. 2.2730, 102.2950"
            value={coords}
            onChange={(e) => {
              setCoords(e.target.value);
              const m = e.target.value.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
              setL({ ...l, latitude: m ? Number(m[1]) : null, longitude: m ? Number(m[2]) : null });
            }} />
          <p className="mt-1 text-xs text-stone-500">In Google Maps, long-press (or right-click) the homestay and tap the numbers to copy them.</p>
        </div>
        <div><label className="label">Council (PBT) licence no.</label><input className="input" value={l.licence_no ?? ""} onChange={set("licence_no")} /></div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" disabled={!isAdmin} checked={Boolean(l.licence_verified)} onChange={(e) => setL({ ...l, licence_verified: e.target.checked })} />
            Licence verified {!isAdmin && "(set by admin)"}
          </label>
        </div>
        <div className="sm:col-span-2"><label className="label">Airbnb / Booking.com iCal links (one per line)</label>
          <textarea className="input font-mono text-xs" rows={2} value={(l.ical_urls ?? []).join("\n")} onChange={(e) => setL({ ...l, ical_urls: e.target.value.split("\n") })} />
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button className="btn-primary" disabled={busy}>Save</button>
          {msg && <span className="text-sm text-stone-600">{msg}</span>}
        </div>
      </form>

      {!isNew && <>
        <section className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-ink">Photos <span className="text-sm font-normal text-stone-500">(first photo is the cover)</span></h2>
            <label className="btn-ghost cursor-pointer"><Upload size={16} />Upload
              <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map((p) => (
              <div key={p.id} className="group relative h-28 overflow-hidden rounded-xl bg-stone-200 bg-cover bg-center" style={{ backgroundImage: `url(${p.url})` }}>
                <button onClick={() => removePhoto(p)} className="absolute right-2 top-2 rounded-full bg-white/90 p-1.5 text-red-600" aria-label="Delete photo"><Trash2 size={14} /></button>
              </div>
            ))}
            {!photos.length && <p className="text-sm text-stone-500">No photos yet. Guests see these in WhatsApp.</p>}
          </div>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold text-ink">Blocked dates</h2>
          <form onSubmit={addBlock} className="flex flex-wrap items-end gap-3">
            <div><label className="label">From</label><input className="input" type="date" value={block.start_date} onChange={(e) => setBlock({ ...block, start_date: e.target.value })} required /></div>
            <div><label className="label">Until (checkout day)</label><input className="input" type="date" value={block.end_date} onChange={(e) => setBlock({ ...block, end_date: e.target.value })} required /></div>
            <div className="flex-1"><label className="label">Note</label><input className="input" value={block.note} onChange={(e) => setBlock({ ...block, note: e.target.value })} /></div>
            <button className="btn-ghost">Block</button>
          </form>
          <ul className="divide-y divide-stone-100 text-sm">
            {blocked.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2">
                <span>{b.start_date} → {b.end_date} <span className="text-stone-500">{b.source === "ical" ? "(calendar sync)" : ""} {b.note}</span></span>
                {b.source === "manual" && <button className="text-red-600" onClick={async () => { await supabase.from("blocked_dates").delete().eq("id", b.id); loadChildren(id!); }}><Trash2 size={14} /></button>}
              </li>
            ))}
          </ul>
        </section>
      </>}
    </div>
  );
}
