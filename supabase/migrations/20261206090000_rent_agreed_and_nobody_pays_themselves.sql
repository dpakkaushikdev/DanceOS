-- RENT RE-CUT R1 (6 Dec 2026) — docs/RENT-RECUT.md. The user: "solve renting
-- logics … as an artist there should be no way of paying money to your own …
-- artist while creating a class should not be able to add someone else to take
-- a class on his behalf", then "proceed" with the defaults offered.
--
-- Four guards and one column. Every guard is a TRIGGER on the table the rule is
-- about, so it holds for every function that writes there (record_team_payment,
-- record_session_payment, the dispute's "record the difference", ask_class_person,
-- create_class_with_session, record_rent_payment …) without rewriting any of them.
-- Rows that already exist are not touched: the guards fire on writes only.
-- ⚠ Rule 18: no begin/commit — `db push` wraps the file.

-- ── 1. NOBODY PAYS THEMSELVES ─────────────────────────────────────────────
-- A payout whose person is the one recording it is money moved from your left
-- hand to your right. Co-owners still pay each other: only the caller is refused.
-- The service role (auth.uid() is null) is not a person and is not stopped.
create or replace function public.payouts_not_to_yourself()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if auth.uid() is not null and new.user_id = auth.uid() then
    raise exception 'you cannot pay yourself';
  end if;
  return new;
end;
$$;
comment on function public.payouts_not_to_yourself() is
  'Rent re-cut R1 (6 Dec 2026): a payout to the person recording it is refused.';
create trigger payouts_not_to_yourself
  before insert on public.payouts
  for each row execute function public.payouts_not_to_yourself();

-- ── 2. AN ARTIST PAGE'S CLASS IS TAUGHT BY ITS ARTIST ─────────────────────
-- The page IS the artist: its class's teacher (kind 'artist', asked or
-- confirmed) must be the page's owner. Assistants are untouched.
-- SECURITY DEFINER: it reads businesses and business_members whatever the
-- caller may see.
create or replace function public.artist_page_teacher_is_its_artist()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.kind = 'artist'
     and new.deleted_at is null
     and new.status in ('asked', 'confirmed')
     and exists (select 1 from public.businesses b where b.id = new.business_id and b.type = 'artist_page')
     and not exists (
       select 1 from public.business_members m
        where m.business_id = new.business_id and m.user_id = new.user_id
          and m.member_role = 'owner' and m.deleted_at is null
     ) then
    raise exception 'on an artist page, the artist takes the class';
  end if;
  return new;
end;
$$;
comment on function public.artist_page_teacher_is_its_artist() is
  'Rent re-cut R1 (6 Dec 2026): an artist page''s class is taught by the page''s owner.';
create trigger class_people_artist_page_teacher
  before insert or update of user_id, kind, status, deleted_at on public.class_people
  for each row execute function public.artist_page_teacher_is_its_artist();

-- ── 3. A ROOM HAS A RENT PER SESSION ──────────────────────────────────────
-- What an artist page pays the studio for one session in this room, unless the
-- studio agrees another price when it accepts a class. Null = not priced. Rooms
-- are written through their own policies ("owners and trainers update rooms"),
-- so the column needs nothing more.
alter table public.rooms
  add column rent_inr integer check (rent_inr is null or rent_inr between 0 and 100000);
comment on column public.rooms.rent_inr is
  'Rupees per session an artist page pays to hold a class in this room (rent re-cut, 6 Dec 2026). Null = not priced.';

-- ── 4. A CLASS ACCEPTED INTO A ROOM TAKES THE ROOM'S RENT ─────────────────
-- On the move to 'accepted' (or a class created already accepted — a studio's
-- own artist booking its own room), a class with no rent of its own takes the
-- room's. The studio may still change it with set_venue_rent.
create or replace function public.class_takes_its_rooms_rent()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.venue_status = 'accepted'
     and (tg_op = 'INSERT' or old.venue_status is distinct from 'accepted')
     and new.venue_rent_inr is null
     and new.room_id is not null
     and new.venue_business_id is not null
     and new.venue_business_id <> new.business_id then
    select r.rent_inr into new.venue_rent_inr
      from public.rooms r
     where r.id = new.room_id and r.business_id = new.venue_business_id and r.deleted_at is null;
  end if;
  return new;
end;
$$;
comment on function public.class_takes_its_rooms_rent() is
  'Rent re-cut R1 (6 Dec 2026): a class accepted into a studio''s room takes the room''s rent when it has none.';
create trigger classes_take_their_rooms_rent
  before insert or update of venue_status on public.classes
  for each row execute function public.class_takes_its_rooms_rent();

-- ── 5. RENT IS PAID FOR HELD SESSIONS, AT THE AGREED PRICE ────────────────
-- A rent line is a session already over, of a class whose rent is agreed, at
-- exactly that price. A lump sum (record_rent_amount) writes no lines and is
-- untouched — it stays for old rent with no classes.
create or replace function public.rent_line_is_held_and_agreed()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_ends timestamptz;
  v_rent integer;
begin
  select s.ends_at into v_ends from public.class_sessions s where s.id = new.session_id;
  if v_ends is null or v_ends > now() then
    raise exception 'rent is paid for classes already held';
  end if;
  select c.venue_rent_inr into v_rent from public.classes c where c.id = new.class_id;
  if v_rent is null then
    raise exception 'the studio has not set the rent for this class yet';
  end if;
  if new.rate_inr <> v_rent then
    raise exception 'the rent for this class is ₹% a session', v_rent;
  end if;
  return new;
end;
$$;
comment on function public.rent_line_is_held_and_agreed() is
  'Rent re-cut R1 (6 Dec 2026): a rent line is a held session at the class''s agreed rent.';
create trigger rent_lines_held_and_agreed
  before insert on public.rent_lines
  for each row execute function public.rent_line_is_held_and_agreed();

-- the trigger functions are not callable on their own
revoke all on function public.payouts_not_to_yourself() from public, anon, authenticated;
revoke all on function public.artist_page_teacher_is_its_artist() from public, anon, authenticated;
revoke all on function public.class_takes_its_rooms_rent() from public, anon, authenticated;
revoke all on function public.rent_line_is_held_and_agreed() from public, anon, authenticated;
