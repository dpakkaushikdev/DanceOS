-- 30 Nov 2026 — THE MONEY · MEMBERSHIPS · GUIDE RELEASE (NEXT TO DO #0c8).
-- Approved by the user on 29 Nov 2026 ("a rate per person", "fixed rupee rent
-- per session", the Guide, one go). ⚠ Rule 9: money and RLS.
--
-- What this file does, and nothing else:
--   1. business_payee_rates + set_payee_rate      — a rate per person per business
--   2. classes.venue_rent_inr + set_venue_rent    — fixed rent per session, the venue's
--   3. memberships/membership_passes .styles + .faculty_ids, a snapshot trigger,
--      a guard on membership_uses, set_membership_scope
--   4. classes.memberships_rule                   — off | matching, derived from the switch
--   5. class_bookings.teacher_at_booking + one asserted line in
--      _cancel_one_class_booking                  — hours back if the teacher changed
--   6. profiles.guide + set_my_guide              — the Guide's progress
--
-- No `begin;`/`commit;` (Rule 18). Live bodies are edited by asserted anchor,
-- never re-typed. Nothing is backfilled except teacher_at_booking's NULL (an old
-- seat simply keeps the old rule).

-- ── 1. A RATE PER PERSON PER BUSINESS ─────────────────────────────────────
create table public.business_payee_rates (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rate_inr integer not null check (rate_inr between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  updated_by uuid not null default auth.uid(),
  deleted_at timestamptz
);
create unique index business_payee_rates_one_live
  on public.business_payee_rates (business_id, user_id) where deleted_at is null;
alter table public.business_payee_rates enable row level security;
create policy "runners and the person read a rate"
  on public.business_payee_rates for select to authenticated
  using (public.runs_business(business_id) or user_id = (select auth.uid()));
revoke all on public.business_payee_rates from anon, authenticated;
grant select on public.business_payee_rates to authenticated;
create trigger business_payee_rates_set_updated_at
  before update on public.business_payee_rates
  for each row execute function public.set_updated_at();

create or replace function public.set_payee_rate(p_business_id uuid, p_user_id uuid, p_rate_inr integer)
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
  if not public.is_business_owner(p_business_id) then
    raise exception 'only the owner sets what somebody is paid';
  end if;
  if p_rate_inr is not null and (p_rate_inr < 0 or p_rate_inr > 100000) then
    raise exception 'a rate is between ₹0 and ₹1,00,000 a session';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id and p.deleted_at is null) then
    raise exception 'that person is not on DanceOS';
  end if;
  update public.business_payee_rates
     set deleted_at = now(), updated_by = v_user
   where business_id = p_business_id and user_id = p_user_id and deleted_at is null;
  if p_rate_inr is not null then
    insert into public.business_payee_rates (business_id, user_id, rate_inr, created_by, updated_by)
    values (p_business_id, p_user_id, p_rate_inr, v_user, v_user);
  end if;
  -- a seated person's seat carries the same number (R80's column)
  update public.business_members
     set pay_per_session_inr = coalesce(p_rate_inr, 0), updated_by = v_user
   where business_id = p_business_id and user_id = p_user_id and deleted_at is null;
end;
$$;
revoke all on function public.set_payee_rate(uuid, uuid, integer) from public, anon;
grant execute on function public.set_payee_rate(uuid, uuid, integer) to authenticated, service_role;

-- ── 2. RENT, A FIXED SUM PER SESSION, SET BY THE VENUE ────────────────────
alter table public.classes
  add column venue_rent_inr integer check (venue_rent_inr between 0 and 100000);
comment on column public.classes.venue_rent_inr is
  'Rupees per session the artist owes the VENUE studio, set by the venue when it accepts (30 Nov 2026). Null = no rent agreed.';

create or replace function public.set_venue_rent(p_class_id uuid, p_rent_inr integer)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_class public.classes;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  select * into v_class from public.classes c
   where c.id = p_class_id and c.deleted_at is null and c.venue_business_id is not null;
  if not found then
    raise exception 'this class is not held in a studio''s room';
  end if;
  if not public.runs_business(v_class.venue_business_id) then
    raise exception 'only the studio that holds the room sets its rent';
  end if;
  if v_class.venue_status is distinct from 'accepted' then
    raise exception 'accept the room request first';
  end if;
  if p_rent_inr is not null and (p_rent_inr < 0 or p_rent_inr > 100000) then
    raise exception 'rent is between ₹0 and ₹1,00,000 a session';
  end if;
  update public.classes set venue_rent_inr = p_rent_inr, updated_by = v_user where id = v_class.id;
end;
$$;
revoke all on function public.set_venue_rent(uuid, integer) from public, anon;
grant execute on function public.set_venue_rent(uuid, integer) to authenticated, service_role;

-- ── 3. A MEMBERSHIP'S SCOPE — STYLES AND FACULTY ──────────────────────────
alter table public.memberships
  add column styles text[] not null default '{}',
  add column faculty_ids uuid[] not null default '{}';
alter table public.membership_passes
  add column styles text[] not null default '{}',
  add column faculty_ids uuid[] not null default '{}';
alter table public.memberships
  add constraint memberships_scope_size check (cardinality(styles) <= 100 and cardinality(faculty_ids) <= 100);

create or replace function public.membership_pass_copies_scope()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  select m.styles, m.faculty_ids into new.styles, new.faculty_ids
    from public.memberships m where m.id = new.membership_id;
  new.styles := coalesce(new.styles, '{}');
  new.faculty_ids := coalesce(new.faculty_ids, '{}');
  return new;
end;
$$;
revoke all on function public.membership_pass_copies_scope() from public, anon, authenticated;
create trigger membership_passes_copy_scope
  before insert on public.membership_passes
  for each row execute function public.membership_pass_copies_scope();

create or replace function public.class_artist_of(p_class_id uuid)
returns uuid
language sql
stable
security definer
set search_path to ''
as $$
  select k.user_id from public.class_people k
   where k.class_id = p_class_id and k.kind = 'artist'
     and k.status = 'confirmed' and k.deleted_at is null
   order by k.created_at desc limit 1;
$$;
revoke all on function public.class_artist_of(uuid) from public, anon;
grant execute on function public.class_artist_of(uuid) to authenticated, service_role;

create or replace function public.guard_membership_use_scope()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_pass public.membership_passes;
  v_style text;
  v_artist uuid;
begin
  select * into v_pass from public.membership_passes p where p.id = new.pass_id;
  if not found then
    return new;
  end if;
  select c.style into v_style from public.classes c where c.id = new.class_id;
  if cardinality(v_pass.styles) > 0 and not (v_style = any (v_pass.styles)) then
    raise exception 'This pass covers % — not %', array_to_string(v_pass.styles, ', '), coalesce(v_style, 'this class');
  end if;
  if cardinality(v_pass.faculty_ids) > 0 then
    v_artist := public.class_artist_of(new.class_id);
    if v_artist is null or not (v_artist = any (v_pass.faculty_ids)) then
      raise exception 'This pass covers classes with its own faculty only';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.guard_membership_use_scope() from public, anon, authenticated;
create trigger membership_uses_fit_the_pass
  before insert on public.membership_uses
  for each row execute function public.guard_membership_use_scope();

create or replace function public.set_membership_scope(p_membership_id uuid, p_styles text[], p_faculty_ids uuid[])
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_user uuid := auth.uid();
  v_m public.memberships;
  v_styles text[] := coalesce(p_styles, '{}');
  v_faculty uuid[] := coalesce(p_faculty_ids, '{}');
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  select * into v_m from public.memberships m where m.id = p_membership_id and m.deleted_at is null;
  if not found then
    raise exception 'membership not found';
  end if;
  if not public.is_business_owner(v_m.business_id) then
    raise exception 'only the owner changes what a membership covers';
  end if;
  if cardinality(v_styles) > 100 or cardinality(v_faculty) > 100 then
    raise exception 'that is too many to list';
  end if;
  if exists (select 1 from unnest(v_styles) s where s is null or length(btrim(s)) = 0 or length(s) > 40) then
    raise exception 'a style is a name';
  end if;
  if exists (
    select 1 from unnest(v_faculty) f
     where not exists (select 1 from public.business_members bm
                        where bm.business_id = v_m.business_id and bm.user_id = f and bm.deleted_at is null)
  ) then
    raise exception 'faculty must be on this studio''s team';
  end if;
  update public.memberships
     set styles = (select coalesce(array_agg(distinct s), '{}') from unnest(v_styles) s),
         faculty_ids = (select coalesce(array_agg(distinct f), '{}') from unnest(v_faculty) f),
         updated_by = v_user
   where id = v_m.id;
end;
$$;
revoke all on function public.set_membership_scope(uuid, text[], uuid[]) from public, anon;
grant execute on function public.set_membership_scope(uuid, text[], uuid[]) to authenticated, service_role;

-- ── 4. A CLASS'S MEMBERSHIPS RULE ────────────────────────────────────────
alter table public.classes
  add column memberships_rule text generated always as
    (case when allows_studio_memberships then 'matching' else 'off' end) stored;
comment on column public.classes.memberships_rule is
  'off | matching (30 Nov 2026): derived from allows_studio_memberships, so the switch and the rule never disagree.';

-- ── 5. THE TEACHER AT BOOKING ────────────────────────────────────────────
alter table public.class_bookings add column teacher_at_booking uuid;
comment on column public.class_bookings.teacher_at_booking is
  'The confirmed artist when the seat was booked (30 Nov 2026). If a different teacher runs the class, a cancel gives the pass hours back whatever the window.';

create or replace function public.class_booking_notes_teacher()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  new.teacher_at_booking := public.class_artist_of(new.class_id);
  return new;
end;
$$;
revoke all on function public.class_booking_notes_teacher() from public, anon, authenticated;
create trigger class_bookings_note_teacher
  before insert on public.class_bookings
  for each row execute function public.class_booking_notes_teacher();

do $do$
declare
  v_def text;
  v_old text := $a$perform set_config('dos.called_off', case when p_called_off then 'yes' else 'no' end, true);$a$;
  v_new text := $b$perform set_config('dos.called_off',
    case when p_called_off then 'yes'
         -- 30 Nov 2026: the teacher changed after booking — the hours come back whatever the window
         when v_row.teacher_at_booking is not null
              and v_row.teacher_at_booking is distinct from public.class_artist_of(v_row.class_id) then 'yes'
         else 'no' end, true);$b$;
  v_count int;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = '_cancel_one_class_booking';
  v_count := (length(v_def) - length(replace(v_def, v_old, ''))) / length(v_old);
  if v_count <> 1 then
    raise exception '_cancel_one_class_booking anchor found % times, expected 1', v_count;
  end if;
  execute replace(v_def, v_old, v_new);
end;
$do$;

-- ── 6. THE GUIDE'S PROGRESS ─────────────────────────────────────────────
alter table public.profiles
  add column guide jsonb not null default '{}'::jsonb;
alter table public.profiles
  add constraint profiles_guide_shape check (jsonb_typeof(guide) = 'object' and length(guide::text) <= 4096);
-- ⚠ Rule 9 (R66): profiles has column grants, so a new column needs its own
grant select (guide) on public.profiles to authenticated;

create or replace function public.set_my_guide(p_key text, p_value text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
begin
  if auth.uid() is null then
    raise exception 'sign in first';
  end if;
  if p_key is null or p_key !~ '^[a-z][a-z0-9_:/-]{0,79}$' then
    raise exception 'that is not a guide key';
  end if;
  if p_value is not null and length(p_value) > 40 then
    raise exception 'that is too long';
  end if;
  update public.profiles
     set guide = case when p_value is null then guide - p_key
                      else jsonb_set(coalesce(guide, '{}'::jsonb), array[p_key], to_jsonb(p_value), true) end
   where id = auth.uid() and deleted_at is null;
end;
$$;
revoke all on function public.set_my_guide(text, text) from public, anon;
grant execute on function public.set_my_guide(text, text) to authenticated, service_role;
