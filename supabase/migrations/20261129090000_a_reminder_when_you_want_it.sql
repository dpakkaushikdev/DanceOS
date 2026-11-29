-- A class reminder at the time each person chose, and the one for a class you
-- run opens its scanner (29 Nov 2026).
--
-- The user: "check in the 2 hr reminder should be there but should give a
-- setting for this to set the reminder how long before the class".
--
-- Until now (20261017090000, D11) a session was reminded ONCE, two hours ahead,
-- for everybody on it, and `class_sessions.reminded_at` recorded that. A lead
-- time per PERSON cannot live on the session, so:
--
--   1 `notification_prefs.remind_minutes` — 0 (off), 30, 60, 120, 180, 360 or
--     1440. Default 120, so nobody's reminder moves until they change it.
--   2 `class_session_reminders` — one row per (session, person) reminded. A
--     machine ledger like `rate_limits`: RLS on, NO policy, no client grant, no
--     audit columns or soft delete (Rule 3 waived — nothing edits or deletes a
--     sent reminder, and a row is only "this went out").
--   3 `set_my_reminder_minutes(p_minutes)` — the one door, scoped to auth.uid().
--   4 `remind_upcoming_sessions()` — same name, same signature, same grants;
--     reads each person's lead, claims (session, person) in the ledger before
--     it notifies (so two runs can never send twice), and for somebody who RUNS
--     the class (a confirmed teacher or assistant) the notification opens the
--     class page on its scanner (`?open=scan`).
--   5 the cron job runs every 5 minutes instead of 15, so a 30-minute reminder
--     lands within five minutes of when it was asked for.
--
-- Nothing else moves: no policy, no other function, no grant on anything that
-- exists. Sessions already reminded under the old rule are written into the
-- ledger for their audience, so nobody is reminded twice across the apply.
-- `class_sessions.reminded_at` is left as history and no longer written.
-- No begin/commit (Rule 18).

-- 1 ── the setting
alter table public.notification_prefs
  add column remind_minutes integer not null default 120
  constraint notification_prefs_remind_minutes_check
  check (remind_minutes in (0, 30, 60, 120, 180, 360, 1440));

comment on column public.notification_prefs.remind_minutes is
  'How long before a class this person is reminded, in minutes; 0 = no reminder (29 Nov 2026). Set through set_my_reminder_minutes.';

-- 2 ── the ledger
create table public.class_session_reminders (
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  sent_at timestamptz not null default now(),
  primary key (session_id, user_id)
);

comment on table public.class_session_reminders is
  'One row per (session, person) reminded (29 Nov 2026). Written by remind_upcoming_sessions() only; no client reads or writes it.';

alter table public.class_session_reminders enable row level security;
revoke all on public.class_session_reminders from public, anon, authenticated;

-- sessions the old rule already reminded keep their audience reminded
insert into public.class_session_reminders (session_id, user_id, sent_at)
select distinct s.id, u.user_id, s.reminded_at
  from public.class_sessions s
  join lateral (
    select e.user_id from public.class_bookings e
     where e.session_id = s.id and e.status = 'enrolled' and e.deleted_at is null and e.user_id is not null
    union
    select cp.user_id from public.class_people cp
     where cp.class_id = s.class_id and cp.status = 'confirmed' and cp.deleted_at is null
  ) u on true
 where s.reminded_at is not null and s.starts_at > now() and s.deleted_at is null
on conflict do nothing;

comment on column public.class_sessions.reminded_at is
  'History: when the old two-hours-before reminder went out (11 Oct – 29 Nov 2026). No longer written; class_session_reminders is the ledger now.';

-- 3 ── the door
create function public.set_my_reminder_minutes(p_minutes integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;
  if p_minutes is null or p_minutes not in (0, 30, 60, 120, 180, 360, 1440) then
    raise exception 'pick one of the offered times';
  end if;
  insert into public.notification_prefs (user_id, remind_minutes, created_by, updated_by)
  values (v_user, p_minutes, v_user, v_user)
  on conflict (user_id) do update
     set remind_minutes = excluded.remind_minutes, updated_by = v_user;
  return p_minutes;
end;
$fn$;

comment on function public.set_my_reminder_minutes(integer) is
  'Sets how long before a class the caller is reminded (0 = off). Own row only (29 Nov 2026).';
revoke all on function public.set_my_reminder_minutes(integer) from public, anon;
grant execute on function public.set_my_reminder_minutes(integer) to authenticated;

-- 4 ── the reminder
create or replace function public.remind_upcoming_sessions()
returns integer
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  r record;
  v_when text;
  v_mins integer;
  v_in text;
  n integer := 0;
begin
  for r in
    select x.session_id, x.starts_at, x.title, x.share_slug, x.user_id, bool_or(x.runs) as runs
      from (
        select s.id as session_id, s.starts_at, c.title, c.share_slug, u.user_id, u.runs,
               coalesce(p.remind_minutes, 120) as lead
          from public.class_sessions s
          join public.classes c on c.id = s.class_id
          join lateral (
            select e.user_id, false as runs from public.class_bookings e
             where e.session_id = s.id and e.status = 'enrolled' and e.deleted_at is null and e.user_id is not null
            union all
            select cp.user_id, true as runs from public.class_people cp
             where cp.class_id = c.id and cp.status = 'confirmed' and cp.deleted_at is null
          ) u on true
          left join public.notification_prefs p on p.user_id = u.user_id
         where s.deleted_at is null
           and c.deleted_at is null and c.status = 'published'
           and s.starts_at > now() and s.starts_at <= now() + interval '1440 minutes'
      ) x
     where x.lead > 0
       and x.starts_at <= now() + make_interval(mins => x.lead)
       and not exists (select 1 from public.class_session_reminders d
                        where d.session_id = x.session_id and d.user_id = x.user_id)
     group by x.session_id, x.starts_at, x.title, x.share_slug, x.user_id
  loop
    -- claim it first: two runs can never both send
    insert into public.class_session_reminders (session_id, user_id)
    values (r.session_id, r.user_id)
    on conflict do nothing;
    if not found then
      continue;
    end if;

    v_when := trim(to_char(r.starts_at at time zone 'Asia/Kolkata', 'HH12:MIam'));
    if (r.starts_at at time zone 'Asia/Kolkata')::date > (now() at time zone 'Asia/Kolkata')::date then
      v_when := 'tomorrow at ' || v_when;
    else
      v_when := 'at ' || v_when;
    end if;
    v_mins := greatest(1, ceil(extract(epoch from (r.starts_at - now())) / 60)::integer);
    v_in := case
      when v_mins < 55 then 'In about ' || v_mins || ' minutes'
      when v_mins < 90 then 'In about an hour'
      else 'In about ' || round(v_mins / 60.0)::integer || ' hours'
    end;

    if r.runs then
      perform public.notify(r.user_id, 'class',
        coalesce(r.title, 'Your class') || ' starts ' || v_when || ' — you''re running it',
        v_in || '. Open it to scan people in — the door opens 30 minutes before.',
        '/c/' || coalesce(r.share_slug, '') || '?open=scan');
    else
      perform public.notify(r.user_id, 'class',
        coalesce(r.title, 'Your class') || ' starts ' || v_when,
        v_in || ' — see you on the floor.',
        '/c/' || coalesce(r.share_slug, ''));
    end if;
    n := n + 1;
  end loop;
  return n;
end;
$fn$;

comment on function public.remind_upcoming_sessions() is
  'Reminds everybody booked, the teacher and the assistants before a session, at each person''s own lead time (notification_prefs.remind_minutes, 0 = off), once per person; a person who runs the class is sent to its scanner (29 Nov 2026). Run every 5 minutes by class-reminders.';
revoke all on function public.remind_upcoming_sessions() from public, anon, authenticated;

-- 5 ── every 5 minutes
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'class-reminders') then
      perform cron.unschedule('class-reminders');
    end if;
    perform cron.schedule('class-reminders', '*/5 * * * *', 'select public.remind_upcoming_sessions()');
  end if;
end
$do$;

notify pgrst, 'reload schema';
