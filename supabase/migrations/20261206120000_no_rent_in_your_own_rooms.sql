-- NO RENT IN YOUR OWN ROOMS (6 Dec 2026) — docs/RENT-RECUT.md › "Own rooms".
-- The user, asked "fix room rent issue": 14 of the 17 unpriced room bookings
-- were an artist page renting its OWN owner's studio — rent paid to yourself —
-- and the studio's To do kept asking for a price. Answers given:
--   · "Yes, no rent": an artist page using a studio that shares an owner with it
--     owes no rent — no price is asked, none is due, none can be recorded;
--   · "Use the room price": a class already accepted into a room with no rent
--     takes the room's rent, now (the two waiting at 11ft down) and whenever a
--     studio prices a room later.
-- Rows already written are kept: the two rent payments between such a pair
-- stay as history (the guards fire on writes only).
-- ⚠ Rule 18: no begin/commit — `db push` wraps the file.

-- ── 1. DO TWO BUSINESSES SHARE AN OWNER? ─────────────────────────────────
-- Internal: the triggers below read it whatever the caller may see.
create or replace function public.businesses_share_an_owner(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select p_a is not null and p_b is not null and p_a <> p_b and exists (
    select 1
      from public.business_members m1
      join public.business_members m2 on m2.user_id = m1.user_id
     where m1.business_id = p_a and m1.member_role = 'owner' and m1.deleted_at is null
       and m2.business_id = p_b and m2.member_role = 'owner' and m2.deleted_at is null
  );
$$;
comment on function public.businesses_share_an_owner(uuid, uuid) is
  'No rent in your own rooms (6 Dec 2026): true when one person owns both businesses.';
revoke all on function public.businesses_share_an_owner(uuid, uuid) from public, anon, authenticated;

-- ── 2. WHICH OF THESE ARE RENT-FREE FOR ME? ──────────────────────────────
-- The app's one read: of `p_others`, the businesses that share an owner with
-- `p_business_id`. Answers only somebody who holds a seat on `p_business_id`,
-- and only says yes/no per id they already hold — never who the owners are.
create or replace function public.rent_free_partners(p_business_id uuid, p_others uuid[])
returns setof uuid
language sql
stable
security definer
set search_path to ''
as $$
  select o
    from unnest(coalesce(p_others, '{}'::uuid[])) as o
   where exists (
           select 1 from public.business_members me
            where me.business_id = p_business_id and me.user_id = auth.uid() and me.deleted_at is null
         )
     and public.businesses_share_an_owner(p_business_id, o);
$$;
comment on function public.rent_free_partners(uuid, uuid[]) is
  'No rent in your own rooms (6 Dec 2026): of p_others, those sharing an owner with p_business_id; members of p_business_id only.';
revoke all on function public.rent_free_partners(uuid, uuid[]) from public, anon;
grant execute on function public.rent_free_partners(uuid, uuid[]) to authenticated, service_role;

-- ── 3. NO RENT PAYMENT BETWEEN YOUR OWN BUSINESSES ───────────────────────
-- A rent payment (per class or a lump sum) between a page and a studio with
-- the same owner is money from your left hand to your right — refused, the way
-- `payouts_not_to_yourself` refuses a payout to yourself.
create or replace function public.rent_payment_not_to_yourself()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if public.businesses_share_an_owner(new.payer_business_id, new.venue_business_id) then
    raise exception 'no rent between your own pages — your own rooms are free';
  end if;
  return new;
end;
$$;
comment on function public.rent_payment_not_to_yourself() is
  'No rent in your own rooms (6 Dec 2026): a rent payment between businesses with one owner is refused.';
revoke all on function public.rent_payment_not_to_yourself() from public, anon, authenticated;
create trigger rent_payments_not_to_yourself
  before insert on public.rent_payments
  for each row execute function public.rent_payment_not_to_yourself();

-- ── 4. THE STUDIO SETS NO PRICE FOR ITS OWNER'S OWN PAGE ─────────────────
-- `set_venue_rent` as it was (20261130090000), with one refusal more.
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
  if public.businesses_share_an_owner(v_class.business_id, v_class.venue_business_id) then
    raise exception 'your own artist page uses your rooms free';
  end if;
  if p_rent_inr is not null and (p_rent_inr < 0 or p_rent_inr > 100000) then
    raise exception 'rent is between ₹0 and ₹1,00,000 a session';
  end if;
  update public.classes set venue_rent_inr = p_rent_inr, updated_by = v_user where id = v_class.id;
end;
$$;
revoke all on function public.set_venue_rent(uuid, integer) from public, anon;
grant execute on function public.set_venue_rent(uuid, integer) to authenticated, service_role;

-- ── 5. A CLASS ACCEPTED INTO A ROOM TAKES ITS RENT — NOT IN YOUR OWN ROOMS ─
-- `class_takes_its_rooms_rent` as it was (20261206090000), skipping a page and
-- a studio with one owner.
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
     and new.venue_business_id <> new.business_id
     and not public.businesses_share_an_owner(new.business_id, new.venue_business_id) then
    select r.rent_inr into new.venue_rent_inr
      from public.rooms r
     where r.id = new.room_id and r.business_id = new.venue_business_id and r.deleted_at is null;
  end if;
  return new;
end;
$$;

-- ── 6. A ROOM PRICED LATER PRICES ITS UNPRICED CLASSES ───────────────────
-- The user's "use the room price": when a studio sets (or changes) a room's
-- rent, every class already accepted into that room with NO rent of its own
-- takes it. A class with an agreed price keeps it; your own page's classes stay
-- free.
create or replace function public.room_rent_prices_its_classes()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.rent_inr is not null and new.rent_inr is distinct from old.rent_inr and new.deleted_at is null then
    update public.classes c
       set venue_rent_inr = new.rent_inr
     where c.room_id = new.id
       and c.venue_business_id = new.business_id
       and c.venue_status = 'accepted'
       and c.venue_rent_inr is null
       and c.deleted_at is null
       and c.business_id <> new.business_id
       and not public.businesses_share_an_owner(c.business_id, new.business_id);
  end if;
  return new;
end;
$$;
comment on function public.room_rent_prices_its_classes() is
  'No rent in your own rooms (6 Dec 2026): a room''s new rent prices the unpriced classes already accepted into it (never its owner''s own page''s).';
revoke all on function public.room_rent_prices_its_classes() from public, anon, authenticated;
create trigger rooms_rent_prices_its_classes
  after update of rent_inr on public.rooms
  for each row execute function public.room_rent_prices_its_classes();

-- ── 7. NOW: THE UNPRICED CLASSES IN PRICED ROOMS ─────────────────────────
-- The same rule, once, for rooms priced before this file: on the day it was
-- written, Naman Nanda's Hip-Hop (Room 1, ₹600) and Shashank Hota's Hip-Hop
-- draft (Room 2, ₹800) at 11ft down. Nothing else matches.
update public.classes c
   set venue_rent_inr = r.rent_inr
  from public.rooms r
 where r.id = c.room_id
   and r.business_id = c.venue_business_id
   and r.rent_inr is not null
   and r.deleted_at is null
   and c.venue_status = 'accepted'
   and c.venue_rent_inr is null
   and c.deleted_at is null
   and c.business_id <> c.venue_business_id
   and not public.businesses_share_an_owner(c.business_id, c.venue_business_id);
