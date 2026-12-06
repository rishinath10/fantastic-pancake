import { supabase } from "./supabase";

export interface PublicListing {
  listing_id: string;
  name: string;
  area: string;
  state: string | null;
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  features: string[];
  base_price: number;
  weekend_price: number | null;
  total: number | null;
  nights: number | null;
  photos: string[];
  latitude: number | null;
  longitude: number | null;
  licence_verified: boolean;
}

export interface ListingDetail {
  id: string;
  name: string;
  area: string;
  state: string | null;
  description: string | null;
  bedrooms: number;
  bathrooms: number;
  max_guests: number;
  features: string[];
  house_rules: string | null;
  check_in_time: string;
  check_out_time: string;
  base_price: number;
  weekend_price: number | null;
  cleaning_fee: number;
  min_nights: number;
  licence_verified: boolean;
  latitude: number | null;
  longitude: number | null;
  host_name: string;
  photos: { url: string; caption: string | null }[];
  unavailable: { start: string; end: string }[];
}

export interface SearchParams { area?: string; checkIn?: string; checkOut?: string; guests?: number }

export async function searchListings(p: SearchParams): Promise<PublicListing[]> {
  const { data, error } = await supabase.rpc("public_listings", {
    p_in: p.checkIn || null,
    p_out: p.checkOut || null,
    p_guests: p.guests || 1,
    p_area: p.area || null,
    p_max_total: null,
    p_limit: 60,
  });
  if (error) throw error;
  return (data as PublicListing[]) ?? [];
}

export async function getListing(id: string): Promise<ListingDetail | null> {
  const { data, error } = await supabase.rpc("public_listing", { p_id: id });
  if (error) throw error;
  return (data as ListingDetail) ?? null;
}

// ---- dates (all as local calendar days, "YYYY-MM-DD") ----
export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromISO = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d); };
export const today = () => toISO(new Date());
export const nightsBetween = (a: string, b: string) => Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);
export const fmtDay = (s: string) => fromISO(s).toLocaleDateString("en-MY", { day: "numeric", month: "short" });

/** True if [checkIn, checkOut) overlaps any unavailable range. */
export function overlaps(checkIn: string, checkOut: string, ranges: { start: string; end: string }[]) {
  return ranges.some((r) => checkIn < r.end && checkOut > r.start);
}

/** Same pricing as the database: Friday and Saturday nights use the weekend rate. */
export function quote(l: Pick<ListingDetail, "base_price" | "weekend_price" | "cleaning_fee">, checkIn: string, checkOut: string) {
  let weekday = 0, weekend = 0, room = 0;
  for (let d = checkIn; d < checkOut; d = addDays(d, 1)) {
    const dow = fromISO(d).getDay();
    if (dow === 5 || dow === 6) { weekend++; room += Number(l.weekend_price ?? l.base_price); }
    else { weekday++; room += Number(l.base_price); }
  }
  return { weekday, weekend, room, cleaning: Number(l.cleaning_fee), total: room + Number(l.cleaning_fee) };
}
