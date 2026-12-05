-- Row level security. Edge Functions use the service role and bypass RLS.
alter table public.profiles enable row level security;
alter table public.hosts enable row level security;
alter table public.listings enable row level security;
alter table public.listing_photos enable row level security;
alter table public.blocked_dates enable row level security;
alter table public.guests enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.bookings enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;

-- profiles: read own (admins read all); users may edit name/phone only
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

-- hosts: a user registers one host profile; status/commission only via admin_update_host
create policy hosts_select on public.hosts for select to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy hosts_insert on public.hosts for insert to authenticated
  with check (owner_id = (select auth.uid()) or (select public.is_admin()));
create policy hosts_update on public.hosts for update to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()))
  with check (owner_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update on public.hosts from authenticated;
grant insert (owner_id, business_name, contact_name, phone, ssm_no) on public.hosts to authenticated;
grant update (business_name, contact_name, phone, ssm_no) on public.hosts to authenticated;

-- listings and their children: owner host or admin
create policy listings_all on public.listings for all to authenticated
  using (host_id = (select public.my_host_id()) or (select public.is_admin()))
  with check (host_id = (select public.my_host_id()) or (select public.is_admin()));

create policy photos_all on public.listing_photos for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id
                 and (l.host_id = (select public.my_host_id()) or (select public.is_admin()))))
  with check (exists (select 1 from public.listings l where l.id = listing_id
                 and (l.host_id = (select public.my_host_id()) or (select public.is_admin()))));

create policy blocked_all on public.blocked_dates for all to authenticated
  using (exists (select 1 from public.listings l where l.id = listing_id
                 and (l.host_id = (select public.my_host_id()) or (select public.is_admin()))))
  with check (exists (select 1 from public.listings l where l.id = listing_id
                 and (l.host_id = (select public.my_host_id()) or (select public.is_admin()))));

-- bookings: hosts read bookings on their listings; writes only via service role
create policy bookings_select on public.bookings for select to authenticated
  using ((select public.is_admin()) or exists (
    select 1 from public.listings l where l.id = listing_id and l.host_id = (select public.my_host_id())));

create policy payments_select on public.payments for select to authenticated
  using ((select public.is_admin()) or exists (
    select 1 from public.bookings b join public.listings l on l.id = b.listing_id
     where b.id = booking_id and l.host_id = (select public.my_host_id())));

-- guests: hosts see guests who booked with them
create policy guests_select on public.guests for select to authenticated
  using ((select public.is_admin()) or exists (
    select 1 from public.bookings b join public.listings l on l.id = b.listing_id
     where b.guest_id = guests.id and b.status in ('confirmed', 'completed')
       and l.host_id = (select public.my_host_id())));

-- chats: admin only (read; replies go through the staff-reply function)
create policy conversations_admin on public.conversations for select to authenticated
  using ((select public.is_admin()));
create policy messages_admin on public.messages for select to authenticated
  using ((select public.is_admin()));

create policy notifications_select on public.notifications for select to authenticated
  using ((select public.is_admin()) or host_id = (select public.my_host_id()));

-- Storage: public listing photos, hosts upload into a folder named after their host id
insert into storage.buckets (id, name, public) values ('listing-photos', 'listing-photos', true)
  on conflict (id) do nothing;

create policy listing_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos'
              and ((storage.foldername(name))[1] = (select public.my_host_id())::text or (select public.is_admin())));
create policy listing_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos'
         and ((storage.foldername(name))[1] = (select public.my_host_id())::text or (select public.is_admin())));

-- Realtime for the dashboard
alter publication supabase_realtime add table public.messages, public.conversations, public.bookings;
