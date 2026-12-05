-- WhatsApp homestay booking platform: core schema
create extension if not exists btree_gist;

create type public.app_role as enum ('host', 'admin');
create type public.host_status as enum ('pending', 'active', 'suspended');
create type public.listing_status as enum ('draft', 'active', 'paused');
create type public.booking_status as enum ('held', 'confirmed', 'cancelled', 'expired', 'completed');
create type public.payment_status as enum ('created', 'paid', 'failed', 'refunded', 'expired');

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'host',
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data ->> 'full_name');
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- hosts
create table public.hosts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users(id) on delete set null, -- null = managed by admin
  business_name text not null,
  contact_name text,
  phone text not null,                 -- digits incl. country code, e.g. 60123456789
  ssm_no text,
  gateway_account_id text,             -- linked / sub-merchant account at the split gateway
  commission_rate numeric(5,4) not null default 0.10 check (commission_rate between 0 and 0.5),
  status public.host_status not null default 'pending',
  created_at timestamptz not null default now()
);

create or replace function public.my_host_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.hosts where owner_id = auth.uid();
$$;

-- ---------------------------------------------------------------- listings
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.hosts(id) on delete cascade,
  name text not null,
  area text not null,                  -- e.g. "Melaka", "Port Dickson"
  state text,
  address text,                        -- shared with guest only after confirmation
  description text,
  bedrooms int not null default 1 check (bedrooms >= 0),
  bathrooms int not null default 1 check (bathrooms >= 0),
  max_guests int not null default 2 check (max_guests > 0),
  features text[] not null default '{}',
  house_rules text,
  check_in_time text not null default '15:00',
  check_out_time text not null default '12:00',
  base_price numeric(10,2) not null check (base_price > 0),
  weekend_price numeric(10,2) check (weekend_price is null or weekend_price > 0),  -- Fri & Sat nights
  cleaning_fee numeric(10,2) not null default 0 check (cleaning_fee >= 0),
  min_nights int not null default 1 check (min_nights >= 1),
  licence_no text,
  licence_verified boolean not null default false,
  status public.listing_status not null default 'draft',
  ical_urls text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index listings_host_idx on public.listings(host_id);
create index listings_status_idx on public.listings(status);

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  url text not null,
  caption text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index listing_photos_listing_idx on public.listing_photos(listing_id, sort);

create table public.blocked_dates (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  start_date date not null,
  end_date date not null,              -- exclusive (checkout day)
  source text not null default 'manual' check (source in ('manual', 'ical')),
  external_uid text,
  note text,
  created_at timestamptz not null default now(),
  check (end_date > start_date),
  unique (listing_id, source, external_uid)
);
create index blocked_dates_listing_idx on public.blocked_dates(listing_id);

-- ---------------------------------------------------------------- guests & chat
create table public.guests (
  id uuid primary key default gen_random_uuid(),
  wa_phone text not null unique,
  name text,
  created_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.guests(id) on delete cascade,
  channel text not null default 'whatsapp' check (channel in ('whatsapp', 'simulator')),
  mode text not null default 'ai' check (mode in ('ai', 'human')),
  handover_reason text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (guest_id, channel)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role text not null check (role in ('guest', 'assistant', 'staff', 'system')),
  kind text not null default 'text' check (kind in ('text', 'image')),
  content text,
  media_url text,
  wa_message_id text unique,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages(conversation_id, created_at);

-- ---------------------------------------------------------------- bookings & payments
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  listing_id uuid not null references public.listings(id),
  guest_id uuid not null references public.guests(id),
  conversation_id uuid references public.conversations(id) on delete set null,
  guest_name text,
  check_in date not null,
  check_out date not null,
  guests int not null default 1 check (guests > 0),
  nights int generated always as (check_out - check_in) stored,
  room_total numeric(10,2) not null,
  cleaning_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null,
  commission_rate numeric(5,4) not null,
  commission_amount numeric(10,2) not null,
  host_amount numeric(10,2) not null,
  status public.booking_status not null default 'held',
  hold_expires_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (check_out > check_in),
  constraint no_double_booking exclude using gist (
    listing_id with =,
    daterange(check_in, check_out, '[)') with &&
  ) where (status in ('held', 'confirmed', 'completed'))
);
create index bookings_listing_idx on public.bookings(listing_id, check_in);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  provider text not null default 'mock',
  provider_ref text,
  amount numeric(10,2) not null,
  host_amount numeric(10,2) not null,
  platform_amount numeric(10,2) not null,
  host_account text,
  status public.payment_status not null default 'created',
  checkout_url text,
  raw jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index payments_booking_idx on public.payments(booking_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  host_id uuid references public.hosts(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  channel text not null default 'whatsapp',
  recipient text,
  body text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed', 'skipped')),
  error text,
  created_at timestamptz not null default now()
);
