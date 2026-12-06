export type HostStatus = "pending" | "active" | "suspended";
export type ListingStatus = "draft" | "active" | "paused";
export type BookingStatus = "held" | "confirmed" | "cancelled" | "expired" | "completed";

export interface Host {
  id: string;
  owner_id: string | null;
  business_name: string;
  contact_name: string | null;
  phone: string;
  ssm_no: string | null;
  gateway_account_id: string | null;
  commission_rate: number;
  status: HostStatus;
  created_at: string;
}

export interface Listing {
  id: string;
  host_id: string;
  name: string;
  area: string;
  state: string | null;
  address: string | null;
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
  licence_no: string | null;
  licence_verified: boolean;
  status: ListingStatus;
  ical_urls: string[];
  latitude: number | null;
  longitude: number | null;
}

export interface Photo { id: string; listing_id: string; url: string; caption: string | null; sort: number }
export interface Blocked { id: string; listing_id: string; start_date: string; end_date: string; source: string; note: string | null }

export interface Booking {
  id: string;
  ref: string;
  listing_id: string;
  guest_name: string | null;
  check_in: string;
  check_out: string;
  guests: number;
  nights: number;
  total: number;
  commission_amount: number;
  host_amount: number;
  status: BookingStatus;
  hold_expires_at: string | null;
  created_at: string;
  listings?: { name: string } | null;
  guest?: { wa_phone: string; name: string | null } | null;
}
