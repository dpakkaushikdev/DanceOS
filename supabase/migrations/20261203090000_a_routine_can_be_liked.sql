-- A ROUTINE CAN BE LIKED (3 Dec 2026, the user: "can we also option to like the
-- routines").
--
-- One table, two functions, nothing else. No existing table, column, policy or
-- function is touched. No `begin;`/`commit;` (Rule 18).
--
--   routine_likes              one live row per person per routine; unliking
--                              soft-deletes it (Rule 3), liking again starts a
--                              fresh live row. RLS on; a person reads ONLY their
--                              own rows; no insert/update/delete policy at all.
--   set_routine_like(id, on)   the one door: signed in, the routine must be one
--                              the caller may SEE (their own, or a live routine
--                              on a published class of a listed business — the
--                              exact rule the routines SELECT policies keep), and
--                              a person may not like their own. Idempotent.
--   routine_like_counts(ids)   aggregate-only: how many like each routine and
--                              whether the CALLER does — answered only for a
--                              routine the caller may see. Who liked is never
--                              returned to anybody.
--
-- Audit columns carry NO foreign key into auth.users (the 19 Sep defect that made
-- an account undeletable).

create table if not exists public.routine_likes (
  id uuid primary key default gen_random_uuid(),
  routine_id uuid not null references public.routines (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  updated_by uuid not null default auth.uid(),
  deleted_at timestamptz
);
comment on table public.routine_likes is
  'Who likes a routine (3 Dec 2026). One live row per person per routine; unlike soft-deletes. Written only through set_routine_like; counted only through routine_like_counts.';

create unique index if not exists routine_likes_live_idx
  on public.routine_likes (routine_id, user_id) where deleted_at is null;
create index if not exists routine_likes_user_idx
  on public.routine_likes (user_id) where deleted_at is null;

drop trigger if exists routine_likes_updated_at on public.routine_likes;
create trigger routine_likes_updated_at before update on public.routine_likes
  for each row execute function public.set_updated_at();

alter table public.routine_likes enable row level security;
revoke all on public.routine_likes from public, anon, authenticated;
grant select on public.routine_likes to authenticated;

drop policy if exists "people read their own likes" on public.routine_likes;
create policy "people read their own likes" on public.routine_likes
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ── may this caller see this routine? (the routines SELECT policies, as one test)
create or replace function public.routine_is_visible_to_me(p_routine_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.routines r
     where r.id = p_routine_id
       and (
         r.owner_id = (select auth.uid())
         or (r.deleted_at is null and public.routine_is_on_a_public_class(r.id))
       )
  );
$$;
revoke all on function public.routine_is_visible_to_me(uuid) from public, anon, authenticated;

-- ── the one door ────────────────────────────────────────────────────────────
create or replace function public.set_routine_like(p_routine_id uuid, p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_owner uuid;
begin
  if v_me is null then
    raise exception 'sign in to like a routine';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_me and p.deleted_at is null) then
    raise exception 'finish setting up your profile first';
  end if;
  select r.owner_id into v_owner
    from public.routines r
   where r.id = p_routine_id and r.deleted_at is null;
  if v_owner is null or not public.routine_is_visible_to_me(p_routine_id) then
    raise exception 'that routine is not open to you';
  end if;
  if v_owner = v_me then
    raise exception 'you cannot like your own routine';
  end if;

  if p_on then
    if not exists (
      select 1 from public.routine_likes l
       where l.routine_id = p_routine_id and l.user_id = v_me and l.deleted_at is null
    ) then
      insert into public.routine_likes (routine_id, user_id, created_by, updated_by)
      values (p_routine_id, v_me, v_me, v_me);
    end if;
  else
    update public.routine_likes
       set deleted_at = now(), updated_by = v_me
     where routine_id = p_routine_id and user_id = v_me and deleted_at is null;
  end if;
end;
$$;
revoke all on function public.set_routine_like(uuid, boolean) from public, anon, authenticated;
grant execute on function public.set_routine_like(uuid, boolean) to authenticated;

-- ── how many, and do I ──────────────────────────────────────────────────────
create or replace function public.routine_like_counts(p_routine_ids uuid[])
returns table (routine_id uuid, likes integer, liked boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id,
         (select count(*)::integer from public.routine_likes l
           where l.routine_id = r.id and l.deleted_at is null),
         exists (select 1 from public.routine_likes l
                  where l.routine_id = r.id and l.deleted_at is null
                    and l.user_id = (select auth.uid()))
    from public.routines r
   where r.id = any (coalesce(p_routine_ids, '{}'::uuid[]))
     and (
       r.owner_id = (select auth.uid())
       or (r.deleted_at is null and public.routine_is_on_a_public_class(r.id))
     )
   limit 200;
$$;
revoke all on function public.routine_like_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.routine_like_counts(uuid[]) to anon, authenticated;
