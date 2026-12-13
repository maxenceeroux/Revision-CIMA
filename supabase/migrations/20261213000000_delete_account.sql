-- CIMA revision app: self-service account deletion (GDPR right to erasure).
--
--   1. Safety net: every foreign key from public.* to auth.users or
--      public.profiles is ON DELETE CASCADE (all of them already are; any
--      non-cascading one is recreated with ON DELETE CASCADE).
--   2. public.delete_my_account(): deletes the caller's auth.users row, so
--      profiles, card_states, attempts, exam_sessions, badges,
--      push_subscriptions, lesson_progress and mcs_drafts go with it.
--      Avatar files: the app removes them first through the Storage API
--      (Supabase blocks direct deletes on storage.objects); the function
--      then removes any leftover avatars/<uid>/* metadata rows when allowed.
--
-- Idempotent. Callable only by an authenticated user, for himself only
-- (no argument: the target is always auth.uid()). No secret in this file.

-- 1. Foreign keys to auth.users / public.profiles: ON DELETE CASCADE ---------
do $$
declare
  r record;
begin
  for r in
    select c.conname, c.conrelid::regclass as tbl, pg_get_constraintdef(c.oid) as def
    from pg_constraint c
    join pg_namespace n on n.oid = c.connamespace
    where c.contype = 'f'
      and n.nspname = 'public'
      and c.confrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
      and c.confdeltype <> 'c'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
    execute format('alter table %s add constraint %I %s on delete cascade',
      r.tbl, r.conname, regexp_replace(r.def, '\s+ON DELETE \w+( \w+)?', '', 'i'));
    raise notice 'FK %.% now ON DELETE CASCADE', r.tbl, r.conname;
  end loop;
end $$;

-- 2. delete_my_account() -------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Leftover avatar metadata (files are removed by the app via the Storage API).
  -- Supabase may forbid direct deletes on storage.objects: never block the
  -- account deletion for that.
  begin
    delete from storage.objects
    where bucket_id = 'avatars'
      and (storage.foldername(name))[1] = v_uid::text;
  exception when others then
    raise notice 'avatar rows not deleted: %', sqlerrm;
  end;

  -- Cascades to profiles and every per-user table.
  delete from auth.users where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
