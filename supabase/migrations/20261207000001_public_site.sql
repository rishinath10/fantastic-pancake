-- Public (guest-facing) website: map coordinates and read-only functions callable without signing in.
-- None of these return a listing's exact address or any guest data, except to someone who holds
-- a booking's reference + phone, or a payment's unguessable id.

alter table public.listings
  add column if not exists latitude double precision check (latitude between -90 and 90),
  add column if not exists longitude double precision check (longitude between -180 and 180);

-- quote_stay: return nothing when dates are missing (so it can be lateral-joined for browsing)
create or replace function public.quote_stay(p_listing uuid, p_in date, p_out date)
returns table (room_total numeric, cleaning_fee numeric, total numeric, nights int)
language plpgsql stable security definer set search_path = public as $$
declare
  l public.listings;
  v_room numeric := 0;
  d date;
begin
  if p_in is null or p_out is null or p_out <= p_in or p_out - p_in > 60 then
    return;
  end if;
  select * into l from public.listings where id = p_listing;
  if not found then
    return;
  end if;
  d := p_in;
  while d < p_out loop
    v_room := v_room + case when extract(isodow from d) in (5, 6)
                            then coalesce(l.weekend_price, l.base_price)
                            else l.base_price end;
    d := d + 1;
  end loop;
  room_total := round(v_room, 2);
  cleaning_fee := l.cleaning_fee;
  total := round(v_room + l.cleaning_fee, 2);
  nights := p_out - p_in;
  return next;
end $$;

-- Browse / search for the public site. Dates are optional; with dates only available homestays are returned.
create or replace function public.public_listings(
  p_in date default null, p_out date default null, p_guests int default 1,
  p_area text default null, p_max_total numeric default null, p_limit int default 60)
returns table (listing_id uuid, name text, area text, state text, bedrooms int, bathrooms int, max_guests int,
               features text[], base_price numeric, weekend_price numeric, total numeric, nights int,
               photos text[], latitude double precision, longitude double precision, licence_verified boolean)
language plpgsql stable security definer set search_path = public as $$
declare
  has_dates boolean := p_in is not null and p_out is not null;
begin
  if has_dates and (p_out <= p_in or p_out - p_in > 60) then
    return;
  end if;
  return query
  select l.id, l.name, l.area, l.state, l.bedrooms, l.bathrooms, l.max_guests, l.features,
         l.base_price, l.weekend_price, q.total, q.nights,
         array(select ph.url from public.listing_photos ph where ph.listing_id = l.id order by ph.sort, ph.created_at limit 6),
         l.latitude, l.longitude, l.licence_verified
    from public.listings l
    join public.hosts h on h.id = l.host_id
    left join lateral public.quote_stay(l.id, p_in, p_out) q on true
   where l.status = 'active' and h.status = 'active'
     and l.max_guests >= greatest(coalesce(p_guests, 1), 1)
     and (p_area is null or p_area = ''
          or l.area ilike '%' || p_area || '%'
          or l.state ilike '%' || p_area || '%'
          or l.name ilike '%' || p_area || '%')
     and (not has_dates or ((p_out - p_in) >= l.min_nights
                            and p_in >= (now() at time zone 'Asia/Kuala_Lumpur')::date
                            and public.is_available(l.id, p_in, p_out)))
     and (p_max_total is null or coalesce(q.total, l.base_price) <= p_max_total)
   order by coalesce(q.total, l.base_price)
   limit least(greatest(coalesce(p_limit, 60), 1), 100);
end $$;

-- One listing for its public page: details (no address), photos and unavailable date ranges.
create or replace function public.public_listing(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', l.id, 'name', l.name, 'area', l.area, 'state', l.state, 'description', l.description,
    'bedrooms', l.bedrooms, 'bathrooms', l.bathrooms, 'max_guests', l.max_guests, 'features', l.features,
    'house_rules', l.house_rules, 'check_in_time', l.check_in_time, 'check_out_time', l.check_out_time,
    'base_price', l.base_price, 'weekend_price', l.weekend_price, 'cleaning_fee', l.cleaning_fee,
    'min_nights', l.min_nights, 'licence_verified', l.licence_verified,
    'latitude', l.latitude, 'longitude', l.longitude,
    'host_name', coalesce(h.contact_name, h.business_name),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('url', ph.url, 'caption', ph.caption) order by ph.sort, ph.created_at)
                          from public.listing_photos ph where ph.listing_id = l.id), '[]'::jsonb),
    'unavailable', coalesce((
      select jsonb_agg(jsonb_build_object('start', r.s, 'end', r.e) order by r.s) from (
        select b.check_in s, b.check_out e from public.bookings b
         where b.listing_id = l.id and b.check_out >= current_date
           and (b.status in ('confirmed', 'completed') or (b.status = 'held' and b.hold_expires_at > now()))
        union all
        select x.start_date, x.end_date from public.blocked_dates x
         where x.listing_id = l.id and x.end_date >= current_date
      ) r), '[]'::jsonb))
  from public.listings l
  join public.hosts h on h.id = l.host_id
  where l.id = p_id and l.status = 'active' and h.status = 'active';
$$;

-- Normalise a Malaysian phone number to digits with country code (012... -> 6012...)
create or replace function public.normalise_phone(p text) returns text
language sql immutable as $$
  select case when d like '0%' then '6' || d else d end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) x;
$$;

-- Guest "My bookings": needs both the booking reference and the phone number it was made with.
create or replace function public.guest_lookup(p_phone text, p_ref text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ref', b.ref, 'status', b.status, 'check_in', b.check_in, 'check_out', b.check_out, 'nights', b.nights,
    'guests', b.guests, 'total', b.total, 'guest_name', b.guest_name, 'hold_expires_at', b.hold_expires_at,
    'listing_id', l.id, 'listing_name', l.name, 'area', l.area,
    'photo', (select ph.url from public.listing_photos ph where ph.listing_id = l.id order by ph.sort limit 1),
    'payment_id', case when b.status = 'held' then
        (select p.id from public.payments p where p.booking_id = b.id and p.status = 'created' order by p.created_at desc limit 1) end,
    'address', case when b.status in ('confirmed', 'completed') then l.address end,
    'check_in_time', l.check_in_time, 'check_out_time', l.check_out_time,
    'host_name', case when b.status in ('confirmed', 'completed') then coalesce(h.contact_name, h.business_name) end,
    'host_phone', case when b.status in ('confirmed', 'completed') then h.phone end)
  from public.bookings b
  join public.guests g on g.id = b.guest_id
  join public.listings l on l.id = b.listing_id
  join public.hosts h on h.id = l.host_id
  where upper(b.ref) = upper(trim(p_ref))
    and g.wa_phone = public.normalise_phone(p_phone)
    and length(public.normalise_phone(p_phone)) >= 9;
$$;

-- Checkout page: after a confirmed payment, also show where to go and who to contact.
create or replace function public.get_payment_public(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'amount', p.amount, 'status', p.status, 'provider', p.provider,
    'booking_ref', b.ref, 'booking_status', b.status, 'guest_name', b.guest_name,
    'check_in', b.check_in, 'check_out', b.check_out, 'nights', b.nights, 'guests', b.guests,
    'hold_expires_at', b.hold_expires_at, 'listing_id', l.id, 'listing_name', l.name, 'area', l.area,
    'host_amount', p.host_amount, 'platform_amount', p.platform_amount,
    'check_in_time', l.check_in_time, 'check_out_time', l.check_out_time,
    'address', case when p.status = 'paid' and b.status = 'confirmed' then l.address end,
    'host_name', case when p.status = 'paid' and b.status = 'confirmed' then coalesce(h.contact_name, h.business_name) end,
    'host_phone', case when p.status = 'paid' and b.status = 'confirmed' then h.phone end)
  from public.payments p
  join public.bookings b on b.id = p.booking_id
  join public.listings l on l.id = b.listing_id
  join public.hosts h on h.id = l.host_id
  where p.id = p_id;
$$;

revoke execute on function public.quote_stay(uuid, date, date) from public, anon, authenticated;
grant execute on function public.public_listings(date, date, int, text, numeric, int) to anon, authenticated;
grant execute on function public.public_listing(uuid) to anon, authenticated;
grant execute on function public.guest_lookup(text, text) to anon, authenticated;
grant execute on function public.get_payment_public(uuid) to anon, authenticated;

-- Demo coordinates for the seeded listings
update public.listings set latitude = 2.2730, longitude = 102.2950 where name = 'Villa Kenanga' and latitude is null;
update public.listings set latitude = 2.2180, longitude = 102.1960 where name = 'Rumah Teratai' and latitude is null;
update public.listings set latitude = 2.4950, longitude = 101.8550 where name = 'Seaview Suite PD' and latitude is null;
