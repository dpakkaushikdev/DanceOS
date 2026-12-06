-- MONEY + ROUTINES RE-CUT R1 (6 Dec 2026) — docs/MONEY-ROUTINES-RECUT.md. The user:
-- "routines for crews and visible on their profiles", then "start the entire
-- thing now" with the recommendations offered:
--   · a CREW can own routines — its LEADER adds, edits and removes them;
--   · a LIVE crew routine is public (it shows on the crew's profile);
--   · a LIVE routine of an ARTIST is public (it shows on their profile) — until
--     today only a routine on a published class at a listed studio was;
--   · drafts stay their author's (and a crew's, its leader's).
-- ONE read rule for all of it, `routine_is_public`, which the SELECT policy, the
-- like check and the like counts all ask, so the three cannot drift.
-- ⚠ Rule 18: no begin/commit — `db push` wraps the file.

-- ── 1. a routine may belong to a crew ─────────────────────────────────────
alter table public.routines
  add column crew_id uuid references public.crews (id) on delete cascade;
comment on column public.routines.crew_id is
  'The crew this routine belongs to (6 Dec 2026); null = the author''s own. owner_id stays the author (the leader who made it).';
create index routines_crew on public.routines (crew_id) where deleted_at is null;

-- ── 2. the one read rule ──────────────────────────────────────────────────
-- SECURITY DEFINER for the 42P17 reason the 19 Sep file gives: the policy asks
-- the helper; the helper reads the tables.
create or replace function public.routine_is_public(p_routine_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.routines r
     where r.id = p_routine_id
       and r.deleted_at is null
       and (
         public.routine_is_on_a_public_class(r.id)
         or (r.status = 'live' and r.crew_id is not null
             and exists (select 1 from public.crews c where c.id = r.crew_id and c.deleted_at is null))
         or (r.status = 'live' and r.crew_id is null
             and exists (select 1 from public.artist_ids(array[r.owner_id])))
       )
  );
$$;
revoke all on function public.routine_is_public(uuid) from public;
grant execute on function public.routine_is_public(uuid) to anon, authenticated;

drop policy if exists "anyone reads a routine on a public class" on public.routines;
create policy "anyone reads a public routine" on public.routines
  for select to anon, authenticated
  using (public.routine_is_public(id));

-- a crew's leader reads all of its routines, drafts too
create policy "a crew's leader reads its routines" on public.routines
  for select to authenticated
  using (crew_id is not null and deleted_at is null and public.is_crew_leader(crew_id));

-- ── 3. may this caller see it (likes) — the same rule ─────────────────────
create or replace function public.routine_is_visible_to_me(p_routine_id uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.routines r
     where r.id = p_routine_id
       and (
         r.owner_id = (select auth.uid())
         or public.routine_is_public(r.id)
         or (r.crew_id is not null and r.deleted_at is null and public.is_crew_leader(r.crew_id))
       )
  );
$$;
revoke all on function public.routine_is_visible_to_me(uuid) from public, anon, authenticated;

create or replace function public.routine_like_counts(p_routine_ids uuid[])
returns table (routine_id uuid, likes integer, liked boolean)
language sql
stable
security definer
set search_path to ''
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
       or public.routine_is_public(r.id)
       or (r.crew_id is not null and r.deleted_at is null and public.is_crew_leader(r.crew_id))
     )
   limit 200;
$$;
revoke all on function public.routine_like_counts(uuid[]) from public, anon, authenticated;
grant execute on function public.routine_like_counts(uuid[]) to anon, authenticated;

-- ── 4. saving: the author, or a crew routine's leader ─────────────────────
-- A new trailing argument, so the old nine-argument function is dropped first
-- (PostgREST matches by name: a call without p_crew_id takes the default).
drop function if exists public.save_routine(uuid, text, text, text, text, text, boolean, text, text);
create or replace function public.save_routine(
  p_routine_id uuid,
  p_title text,
  p_style text,
  p_level text,
  p_song_title text,
  p_song_url text,
  p_song_is_file boolean,
  p_video_url text,
  p_status text,
  p_crew_id uuid default null
)
returns public.routines
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_row public.routines;
  v_old public.routines;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  if p_title is null or char_length(btrim(p_title)) < 1 then
    raise exception 'name the routine';
  end if;
  if p_style is null or char_length(btrim(p_style)) < 1 then
    raise exception 'pick a dance style';
  end if;
  if p_level not in ('all', 'beginner', 'intermediate', 'professional') then
    raise exception 'invalid level';
  end if;
  if p_status not in ('live', 'draft') then
    raise exception 'invalid status';
  end if;

  if p_routine_id is not null then
    select * into v_old from public.routines r
     where r.id = p_routine_id and r.deleted_at is null
       and (r.owner_id = v_user or (r.crew_id is not null and public.is_crew_leader(r.crew_id)));
    if v_old.id is null then
      raise exception 'that routine is not yours';
    end if;
  elsif p_crew_id is not null and not public.is_crew_leader(p_crew_id) then
    raise exception 'only the crew''s leader adds its routines';
  end if;

  -- A LINK IS A WEB ADDRESS, AND A FILE IS IN ITS AUTHOR'S FOLDER (the 11 Sep
  -- lesson). A leader editing a crew routine another leader made keeps that
  -- author's file, so the author's folder is accepted too.
  if p_song_url is not null and btrim(p_song_url) <> '' then
    if p_song_is_file then
      if btrim(p_song_url) !~ ('^routines/' || v_user::text || '/[^[:space:]]+$')
         and (v_old.id is null or btrim(p_song_url) !~ ('^routines/' || v_old.owner_id::text || '/[^[:space:]]+$')) then
        raise exception 'that file is not in your own folder';
      end if;
    elsif btrim(p_song_url) !~* '^https?://[^[:space:]]+$' then
      raise exception 'a song link is a web address starting with http:// or https://';
    end if;
  end if;
  if p_video_url is not null and btrim(p_video_url) <> ''
     and btrim(p_video_url) !~* '^https?://[^[:space:]]+$' then
    raise exception 'a video link is a web address starting with http:// or https://';
  end if;

  if p_routine_id is null then
    insert into public.routines (owner_id, crew_id, title, style, level, song_title, song_url, song_is_file, video_url, status)
    values (v_user, p_crew_id, btrim(p_title), btrim(p_style), p_level,
            nullif(btrim(p_song_title), ''), nullif(btrim(p_song_url), ''), coalesce(p_song_is_file, false),
            nullif(btrim(p_video_url), ''), p_status)
    returning * into v_row;
    return v_row;
  end if;

  update public.routines
     set title = btrim(p_title),
         style = btrim(p_style),
         level = p_level,
         song_title = nullif(btrim(p_song_title), ''),
         song_url = nullif(btrim(p_song_url), ''),
         song_is_file = coalesce(p_song_is_file, false),
         video_url = nullif(btrim(p_video_url), ''),
         status = p_status,
         updated_by = v_user
   where id = v_old.id
  returning * into v_row;
  return v_row;
end;
$$;
revoke execute on function public.save_routine(uuid, text, text, text, text, text, boolean, text, text, uuid) from public, anon;
grant execute on function public.save_routine(uuid, text, text, text, text, text, boolean, text, text, uuid) to authenticated, service_role;

create or replace function public.delete_routine(p_routine_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  update public.routines r set deleted_at = now(), updated_by = v_user
   where r.id = p_routine_id and r.deleted_at is null
     and (r.owner_id = v_user or (r.crew_id is not null and public.is_crew_leader(r.crew_id)));
  if not found then
    raise exception 'that routine is not yours';
  end if;
  -- the classes keep running; the link is what goes (S_routinedetail's own words)
  update public.class_routines set deleted_at = now(), updated_by = v_user
   where routine_id = p_routine_id and deleted_at is null;
end;
$$;
revoke execute on function public.delete_routine(uuid) from public, anon;
grant execute on function public.delete_routine(uuid) to authenticated, service_role;

-- ── 5. "Yours" is your own — a crew's routines are the crew's desk ────────
create or replace function public.my_routines()
returns table (
  id uuid, title text, style text, level text,
  song_title text, song_url text, song_is_file boolean, video_url text, status text,
  created_at timestamptz,
  classes integer, sessions integer, students integer
)
language sql
stable
security definer
set search_path to ''
as $$
  with mine as (
    select r.* from public.routines r
     where r.owner_id = auth.uid() and r.deleted_at is null and r.crew_id is null
  ),
  held as (
    select cr.routine_id,
           count(distinct cr.class_id)::integer as n_classes,
           count(distinct s.id)::integer as n_sessions
      from public.class_routines cr
      join public.classes c on c.id = cr.class_id and c.deleted_at is null
      left join public.class_sessions s
        on s.class_id = c.id and s.deleted_at is null and s.ends_at < now()
     where cr.deleted_at is null
       and cr.routine_id in (select id from mine)
     group by cr.routine_id
  ),
  who as (
    select cr.routine_id, count(distinct a.user_id)::integer as n_students
      from public.class_routines cr
      join public.attendance a on a.class_id = cr.class_id and a.deleted_at is null
     where cr.deleted_at is null and cr.routine_id in (select id from mine)
     group by cr.routine_id
  )
  select m.id, m.title, m.style, m.level,
         m.song_title, m.song_url, m.song_is_file, m.video_url, m.status, m.created_at,
         coalesce(h.n_classes, 0), coalesce(h.n_sessions, 0), coalesce(w.n_students, 0)
    from mine m
    left join held h on h.routine_id = m.id
    left join who w on w.routine_id = m.id
   order by m.created_at desc;
$$;
revoke execute on function public.my_routines() from public, anon;
grant execute on function public.my_routines() to authenticated;
