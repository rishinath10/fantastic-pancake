-- Security advisor fixes
alter extension btree_gist set schema extensions;

-- Helpers only make sense for signed-in users; admin_update_host checks is_admin() itself.
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.my_host_id() from public, anon;
revoke execute on function public.admin_update_host(uuid, public.host_status, numeric, text) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.my_host_id() to authenticated;
-- get_payment_public stays callable by anon on purpose: the checkout page reads one payment by its unguessable id.
