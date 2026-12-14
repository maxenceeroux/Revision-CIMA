-- ===========================================================================
-- Security fixes (audit 2026-12-14). Idempotent.
--
--   1. attempts: bound client-supplied created_at (no future rows, no rows
--      older than 14 days) and cap volume per user and per local day, so the
--      weekly XP, the class challenge and the badges cannot be inflated by a
--      scripted bulk insert (audit: 10 000 rows in 8 s -> 100 010 XP, 8 badges).
--   2. exam_sessions: sanity checks (0 <= correct <= total <= 500), bounded
--      created_at; only `details` stays updatable by the owner.
--   3. profiles.avatar_url: a public URL must point to this project's Storage
--      host (any host was accepted, e.g. an attacker server logging the IPs
--      of every classmate displaying the leaderboard).
--   4. Defense in depth: drop the Supabase default privileges nobody needs
--      (TRUNCATE bypasses RLS; views and sequences are not writable).
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- 1. attempts
-- ---------------------------------------------------------------------------
-- The offline queue sends created_at (client_id = '<card_id>|<epoch ms>').
-- Future timestamps are clamped to now(), very old ones to now() - 14 days:
-- the row is kept (the queue never blocks), only its date is bounded.
create or replace function private.attempts_bound_created_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_at is null or new.created_at > now() then
    new.created_at := now();
  elsif new.created_at < now() - interval '14 days' then
    new.created_at := now() - interval '14 days';
  end if;
  return new;
end;
$$;
revoke all on function private.attempts_bound_created_at() from public, anon, authenticated;

drop trigger if exists attempts_bound_created_at on public.attempts;
create trigger attempts_bound_created_at
  before insert on public.attempts
  for each row execute function private.attempts_bound_created_at();

-- Daily cap (Europe/Paris day of created_at). 1 000 answers a day is ten
-- times the "turbo_day" badge; a legitimate user never reaches it. One check
-- per statement on the (user, day) pairs touched, via the existing
-- attempts_user_created_idx index.
create or replace function private.attempts_daily_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cap constant int := 1000;
  v_hit record;
begin
  select k.user_id, k.d into v_hit
  from (
    select distinct n.user_id, (n.created_at at time zone 'Europe/Paris')::date as d
    from new_rows n
  ) k
  where (
    select count(*)
    from public.attempts a
    where a.user_id = k.user_id
      and a.created_at >= (k.d::timestamp at time zone 'Europe/Paris')
      and a.created_at <  ((k.d + 1)::timestamp at time zone 'Europe/Paris')
  ) > v_cap
  limit 1;

  if found then
    raise exception 'attempts_daily_limit'
      using errcode = 'P0001',
            detail  = format('More than %s attempts on %s.', v_cap, v_hit.d);
  end if;
  return null;
end;
$$;
revoke all on function private.attempts_daily_cap() from public, anon, authenticated;

drop trigger if exists attempts_daily_cap on public.attempts;
create trigger attempts_daily_cap
  after insert on public.attempts
  referencing new table as new_rows
  for each statement execute function private.attempts_daily_cap();

alter table public.attempts
  drop constraint if exists attempts_ms_check,
  add  constraint attempts_ms_check check (ms is null or ms >= 0),
  drop constraint if exists attempts_card_id_len,
  add  constraint attempts_card_id_len check (char_length(card_id) <= 200);

-- ---------------------------------------------------------------------------
-- 2. exam_sessions
-- ---------------------------------------------------------------------------
alter table public.exam_sessions
  drop constraint if exists exam_sessions_scores_check,
  add  constraint exam_sessions_scores_check
    check (total between 0 and 500 and correct between 0 and total
           and (duration_s is null or duration_s >= 0));

drop trigger if exists exam_sessions_bound_created_at on public.exam_sessions;
create trigger exam_sessions_bound_created_at
  before insert on public.exam_sessions
  for each row execute function private.attempts_bound_created_at();

-- Only `details` is meant to be writable (v3 contract); the table-level
-- UPDATE inherited from Supabase default privileges let the owner rewrite
-- total / correct after the fact.
revoke update on public.exam_sessions from authenticated;
grant update (details) on public.exam_sessions to authenticated;

-- ---------------------------------------------------------------------------
-- 3. profiles.avatar_url: own file, on this project's Storage only
-- ---------------------------------------------------------------------------
create or replace function private.profiles_normalize()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_path text;
begin
  new.username   := nullif(lower(btrim(new.username)), '');
  new.first_name := nullif(btrim(new.first_name), '');
  new.avatar_url := nullif(btrim(new.avatar_url), '');
  if new.avatar_url is not null then
    v_path := new.id::text || '/avatar\.(jpg|jpeg|png|webp)(\?[A-Za-z0-9=&_.-]*)?$';
    if not (
         new.avatar_url ~ ('^https://bjvwhnondzuqjsifyvlz\.supabase\.co/storage/v1/object/public/avatars/' || v_path)
      or new.avatar_url ~ ('^http://(127\.0\.0\.1|localhost):54321/storage/v1/object/public/avatars/' || v_path)
      or new.avatar_url ~ ('^' || v_path)
    ) then
      raise exception 'avatar_url must reference the caller''s own avatars/<user_id>/avatar.<ext> file'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Least privilege (not reachable through PostgREST today, kept tight)
-- ---------------------------------------------------------------------------
revoke truncate, trigger, references
  on public.profiles, public.attempts, public.card_states, public.exam_sessions
  from authenticated;
revoke update on public.attempts from authenticated;
revoke all on public.leaderboard_weekly, public.class_challenge from authenticated;
grant select on public.leaderboard_weekly, public.class_challenge to authenticated;
revoke all on sequence public.attempts_id_seq from anon;
revoke update on sequence public.attempts_id_seq from authenticated;

do $$
begin
  -- MAINTAIN exists from Postgres 17 (Supabase prod), not on 15.
  if current_setting('server_version_num')::int >= 170000 then
    execute 'revoke maintain on public.profiles, public.attempts, public.card_states,
             public.exam_sessions, public.leaderboard_weekly, public.class_challenge
             from authenticated';
  end if;
end;
$$;
