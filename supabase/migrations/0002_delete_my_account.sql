-- Lets a signed-in person delete their own account (same as Ariosifi). Profiles and subscriptions cascade.
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not signed in'; end if;
  delete from public.bird_requests where user_id = uid;   -- Request a bird rows tied to the account go too
  delete from auth.users where id = uid;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
