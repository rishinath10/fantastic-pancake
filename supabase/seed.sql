-- Demo data for testing the chat simulator. Safe to re-run: it only adds rows when the demo host is missing.
do $$
declare
  h uuid;
  l1 uuid; l2 uuid; l3 uuid;
begin
  if exists (select 1 from public.hosts where business_name = 'Demo Stays Sdn Bhd') then
    return;
  end if;

  insert into public.hosts (business_name, contact_name, phone, status, commission_rate)
  values ('Demo Stays Sdn Bhd', 'Demo Host', '60120000000', 'active', 0.10)
  returning id into h;

  insert into public.listings (host_id, name, area, state, address, description, bedrooms, bathrooms, max_guests,
                               features, house_rules, base_price, weekend_price, cleaning_fee, min_nights,
                               licence_no, licence_verified, status)
  values
  (h, 'Villa Kenanga', 'Melaka', 'Melaka', 'Jalan Kenanga 12, Ayer Keroh, Melaka',
   'Three-bedroom pool villa 15 minutes from Jonker Street. Private pool, BBQ pit and karaoke.',
   3, 3, 8, array['pool','bbq','karaoke','wifi','parking','muslim-friendly'],
   'No pork or alcohol. No parties after 11pm. No pets.', 320, 420, 80, 1, 'MBMB-STR-0001', true, 'active')
  returning id into l1;

  insert into public.listings (host_id, name, area, state, address, description, bedrooms, bathrooms, max_guests,
                               features, house_rules, base_price, weekend_price, cleaning_fee, min_nights,
                               licence_no, licence_verified, status)
  values
  (h, 'Rumah Teratai', 'Melaka', 'Melaka', 'Taman Teratai 5, Klebang, Melaka',
   'Cosy kampung-style house near Klebang beach, coconut shake stalls within walking distance.',
   2, 1, 5, array['near beach','wifi','parking','kitchen'],
   'No smoking indoors. Quiet hours after 10pm.', 180, 230, 50, 1, null, false, 'active')
  returning id into l2;

  insert into public.listings (host_id, name, area, state, address, description, bedrooms, bathrooms, max_guests,
                               features, house_rules, base_price, weekend_price, cleaning_fee, min_nights,
                               licence_no, licence_verified, status)
  values
  (h, 'Seaview Suite PD', 'Port Dickson', 'Negeri Sembilan', 'Batu 4, Jalan Pantai, Port Dickson',
   'Sea-view family suite with direct beach access and a shared infinity pool.',
   2, 2, 6, array['pool','sea view','near beach','wifi','parking'],
   'Pool open 8am to 10pm. No pets.', 260, 340, 60, 2, 'MPPD-STR-0042', true, 'active')
  returning id into l3;

  insert into public.listing_photos (listing_id, url, caption, sort) values
  (l1, 'https://picsum.photos/seed/kenanga-pool/1024/683', 'Private pool', 0),
  (l1, 'https://picsum.photos/seed/kenanga-living/1024/683', 'Living room', 1),
  (l1, 'https://picsum.photos/seed/kenanga-bed/1024/683', 'Master bedroom', 2),
  (l2, 'https://picsum.photos/seed/teratai-front/1024/683', 'Front of the house', 0),
  (l2, 'https://picsum.photos/seed/teratai-room/1024/683', 'Bedroom', 1),
  (l3, 'https://picsum.photos/seed/seaview-balcony/1024/683', 'Balcony sea view', 0),
  (l3, 'https://picsum.photos/seed/seaview-pool/1024/683', 'Infinity pool', 1);
end $$;
