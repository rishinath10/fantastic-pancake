-- Pricing, availability, holds and payment confirmation.
-- All of these run with the service role from Edge Functions; clients cannot call them.

create or replace function public.quote_stay(p_listing uuid, p_in date, p_out date)
returns table (room_total numeric, cleaning_fee numeric, total numeric, nights int)
language plpgsql stable security definer set search_path = public as $$
declare
  l public.listings;
  v_room numeric := 0;
  d date;
begin
  select * into l from public.listings where id = p_listing;
  if not found or p_out <= p_in then
    return;
  end if;
  d := p_in;
  while d < p_out loop
    -- Friday (5) and Saturday (6) nights use the weekend rate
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

create or replace function public.is_available(p_listing uuid, p_in date, p_out date)
returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
           select 1 from public.bookings b
           where b.listing_id = p_listing
             and b.status in ('held', 'confirmed', 'completed')
             and not (b.status = 'held' and b.hold_expires_at < now())
             and daterange(b.check_in, b.check_out, '[)') && daterange(p_in, p_out, '[)'))
     and not exists (
           select 1 from public.blocked_dates x
           where x.listing_id = p_listing
             and daterange(x.start_date, x.end_date, '[)') && daterange(p_in, p_out, '[)'));
$$;

create or replace function public.expire_holds() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.bookings set status = 'expired'
   where status = 'held' and hold_expires_at < now();
  get diagnostics n = row_count;
  update public.payments p set status = 'expired'
    from public.bookings b
   where p.booking_id = b.id and b.status = 'expired' and p.status = 'created';
  return n;
end $$;

create or replace function public.search_listings(
  p_in date, p_out date, p_guests int,
  p_area text default null, p_max_total numeric default null,
  p_features text[] default null, p_limit int default 5)
returns table (listing_id uuid, name text, area text, state text, bedrooms int, max_guests int,
               features text[], total numeric, nights int, cover_photo text)
language plpgsql stable security definer set search_path = public as $$
begin
  return query
  select l.id, l.name, l.area, l.state, l.bedrooms, l.max_guests, l.features, q.total, q.nights,
         (select ph.url from public.listing_photos ph where ph.listing_id = l.id
           order by ph.sort, ph.created_at limit 1)
    from public.listings l
    join public.hosts h on h.id = l.host_id
    cross join lateral public.quote_stay(l.id, p_in, p_out) q
   where l.status = 'active' and h.status = 'active'
     and l.max_guests >= p_guests
     and (p_out - p_in) >= l.min_nights
     and (p_area is null or p_area = ''
          or l.area ilike '%' || p_area || '%'
          or l.state ilike '%' || p_area || '%'
          or l.name ilike '%' || p_area || '%')
     and (p_features is null or not exists (
            select 1 from unnest(p_features) f
             where not exists (select 1 from unnest(l.features) lf where lf ilike '%' || f || '%')))
     and (p_max_total is null or q.total <= p_max_total)
     and public.is_available(l.id, p_in, p_out)
   order by q.total
   limit least(coalesce(p_limit, 5), 10);
end $$;

create or replace function public.create_hold(
  p_listing uuid, p_in date, p_out date, p_guests int,
  p_guest uuid, p_conversation uuid, p_guest_name text, p_hold_minutes int default 15)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  l public.listings;
  h public.hosts;
  q record;
  b public.bookings;
  v_commission numeric;
begin
  perform public.expire_holds();

  select * into l from public.listings where id = p_listing and status = 'active';
  if not found then raise exception 'listing_not_available'; end if;
  select * into h from public.hosts where id = l.host_id and status = 'active';
  if not found then raise exception 'listing_not_available'; end if;
  if p_guests > l.max_guests then raise exception 'too_many_guests'; end if;
  if (p_out - p_in) < l.min_nights then raise exception 'below_min_nights'; end if;
  if p_in < (now() at time zone 'Asia/Kuala_Lumpur')::date then raise exception 'date_in_past'; end if;
  if not public.is_available(p_listing, p_in, p_out) then raise exception 'dates_taken'; end if;

  select * into q from public.quote_stay(p_listing, p_in, p_out);
  v_commission := round(q.total * h.commission_rate, 2);

  insert into public.bookings (listing_id, guest_id, conversation_id, guest_name, check_in, check_out,
                               guests, room_total, cleaning_fee, total, commission_rate,
                               commission_amount, host_amount, status, hold_expires_at)
  values (p_listing, p_guest, p_conversation, p_guest_name, p_in, p_out,
          p_guests, q.room_total, q.cleaning_fee, q.total, h.commission_rate,
          v_commission, q.total - v_commission, 'held', now() + make_interval(mins => p_hold_minutes))
  returning * into b;
  return b;
exception
  when exclusion_violation then raise exception 'dates_taken';
end $$;

-- Called by the payment webhook (real gateway) or the mock checkout.
-- Returns the booking; status 'cancelled' means the guest paid after the hold lapsed
-- and someone else took the dates, so a refund is needed.
create or replace function public.mark_payment_paid(p_payment uuid, p_provider_ref text default null, p_raw jsonb default null)
returns public.bookings
language plpgsql security definer set search_path = public as $$
declare
  p public.payments;
  b public.bookings;
begin
  select * into p from public.payments where id = p_payment for update;
  if not found then raise exception 'payment_not_found'; end if;
  select * into b from public.bookings where id = p.booking_id for update;
  if p.status = 'paid' then return b; end if;
  if p.status not in ('created', 'expired') then raise exception 'payment_not_payable'; end if;

  if b.status = 'held' or (b.status = 'expired' and public.is_available(b.listing_id, b.check_in, b.check_out)) then
    update public.bookings set status = 'confirmed', confirmed_at = now(), hold_expires_at = null
     where id = b.id returning * into b;
  elsif b.status = 'expired' then
    update public.bookings set status = 'cancelled' where id = b.id returning * into b;
  end if;

  update public.payments
     set status = 'paid', paid_at = now(),
         provider_ref = coalesce(p_provider_ref, provider_ref),
         raw = coalesce(p_raw, raw)
   where id = p.id;
  return b;
end $$;

-- Public, read-only view of one payment for the checkout page (id is an unguessable uuid).
create or replace function public.get_payment_public(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'amount', p.amount, 'status', p.status, 'provider', p.provider,
    'booking_ref', b.ref, 'booking_status', b.status, 'guest_name', b.guest_name,
    'check_in', b.check_in, 'check_out', b.check_out, 'nights', b.nights, 'guests', b.guests,
    'hold_expires_at', b.hold_expires_at, 'listing_name', l.name, 'area', l.area,
    'host_amount', p.host_amount, 'platform_amount', p.platform_amount)
  from public.payments p
  join public.bookings b on b.id = p.booking_id
  join public.listings l on l.id = b.listing_id
  where p.id = p_id;
$$;

-- Admin-only host management (status, commission, gateway account)
create or replace function public.admin_update_host(p_host uuid, p_status public.host_status,
                                                    p_commission numeric, p_gateway_account text)
returns public.hosts
language plpgsql security definer set search_path = public as $$
declare h public.hosts;
begin
  if not public.is_admin() then raise exception 'not_authorised'; end if;
  update public.hosts
     set status = coalesce(p_status, status),
         commission_rate = coalesce(p_commission, commission_rate),
         gateway_account_id = coalesce(p_gateway_account, gateway_account_id)
   where id = p_host returning * into h;
  return h;
end $$;

-- Only admins (or the service role) may mark a licence as verified
create or replace function public.guard_licence_verified() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() then
    new.licence_verified := case when tg_op = 'UPDATE' then old.licence_verified else false end;
  end if;
  return new;
end $$;
create trigger listings_guard_licence before insert or update on public.listings
  for each row execute function public.guard_licence_verified();

-- Function privileges: lock everything down, then open what clients need
revoke execute on function public.quote_stay(uuid, date, date) from public, anon, authenticated;
revoke execute on function public.is_available(uuid, date, date) from public, anon, authenticated;
revoke execute on function public.expire_holds() from public, anon, authenticated;
revoke execute on function public.search_listings(date, date, int, text, numeric, text[], int) from public, anon, authenticated;
revoke execute on function public.create_hold(uuid, date, date, int, uuid, uuid, text, int) from public, anon, authenticated;
revoke execute on function public.mark_payment_paid(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.guard_licence_verified() from public, anon, authenticated;
grant execute on function public.get_payment_public(uuid) to anon, authenticated;
grant execute on function public.admin_update_host(uuid, public.host_status, numeric, text) to authenticated;

-- Expire lapsed holds every minute
create extension if not exists pg_cron;
select cron.schedule('expire-holds', '* * * * *', $$select public.expire_holds()$$);
