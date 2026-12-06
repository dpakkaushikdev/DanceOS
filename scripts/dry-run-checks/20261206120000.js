/* Checks for 20261206120000_no_rent_in_your_own_rooms.sql — run inside the dry
   run's transaction (scripts/dry-run-migration.js); every write sits in a
   savepoint and the whole run is rolled back. */
module.exports = async (c, { check, one }) => {
  const as = async (uid) => {
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: "authenticated" })]);
    await c.query(`set local role authenticated`);
  };
  const asAnon = async () => {
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role: "anon" })]);
    await c.query(`set local role anon`);
  };
  const root = () => c.query(`reset role`);
  const attempt = async (sql, args) => {
    await c.query("savepoint t");
    try {
      const r = await c.query(sql, args);
      await c.query("release savepoint t");
      return { ok: true, rows: r.rows };
    } catch (e) {
      await c.query("rollback to savepoint t");
      return { ok: false, err: e.message };
    }
  };

  // the self pair: an accepted class whose page and studio share an owner
  const self = await one(`select c.id, c.business_id, c.venue_business_id from public.classes c
      where c.venue_status = 'accepted' and c.deleted_at is null and c.business_id <> c.venue_business_id
        and public.businesses_share_an_owner(c.business_id, c.venue_business_id) limit 1`);
  check(Boolean(self), "a page and a studio with one owner exist (the 14 bookings)");
  const owner = await one(`select m.user_id from public.business_members m where m.business_id = $1 and m.member_role = 'owner' and m.deleted_at is null limit 1`, [self.venue_business_id]);

  // 7 · the backfill: other renters in priced rooms took the room's rent; the self pair stayed free
  const unpricedOthers = await one(`select count(*)::int n from public.classes c join public.rooms r on r.id = c.room_id
      where c.venue_status = 'accepted' and c.deleted_at is null and c.venue_rent_inr is null and r.rent_inr is not null and r.deleted_at is null
        and c.business_id <> c.venue_business_id and not public.businesses_share_an_owner(c.business_id, c.venue_business_id)`);
  check(unpricedOthers.n === 0, "every other renter's class in a priced room now has its room's rent", String(unpricedOthers.n));
  const priced = await one(`select count(*)::int n from public.classes c join public.rooms r on r.id = c.room_id
      where c.venue_status = 'accepted' and c.deleted_at is null and c.venue_rent_inr = r.rent_inr
        and c.updated_at > now() - interval '1 minute'`);
  check(priced.n === 2, "exactly the two waiting classes were priced (Naman's ₹600, Shashank's ₹800)", String(priced.n));
  const selfPriced = await one(`select count(*)::int n from public.classes c where c.venue_status = 'accepted' and c.deleted_at is null
      and c.venue_rent_inr is not null and public.businesses_share_an_owner(c.business_id, c.venue_business_id)`);
  check(selfPriced.n === 0, "no class in its owner's own rooms got a price", String(selfPriced.n));

  // 2 · rent_free_partners — for a member; nothing for anybody else
  const other = await one(`select c.business_id from public.classes c where c.venue_business_id = $1 and c.venue_status = 'accepted'
      and not public.businesses_share_an_owner(c.business_id, c.venue_business_id) and c.business_id <> c.venue_business_id limit 1`, [self.venue_business_id]);
  await as(owner.user_id);
  const free = await attempt(`select * from public.rent_free_partners($1, $2::uuid[]) as id`, [self.venue_business_id, [self.business_id, other.business_id]]);
  check(free.ok && free.rows.length === 1 && free.rows[0].id === self.business_id, "the owner reads their own page as rent-free, and not the other renter", JSON.stringify(free));
  const internal = await attempt(`select public.businesses_share_an_owner($1, $2)`, [self.business_id, self.venue_business_id]);
  check(!internal.ok, "businesses_share_an_owner is not callable by a signed-in user", internal.err || "it went through");
  await root();
  const stranger = await one(`select p.id from public.profiles p where p.deleted_at is null
      and not exists (select 1 from public.business_members m where m.business_id = $1 and m.user_id = p.id) limit 1`, [self.venue_business_id]);
  await as(stranger.id);
  const peek = await attempt(`select * from public.rent_free_partners($1, $2::uuid[])`, [self.venue_business_id, [self.business_id]]);
  check(peek.ok && peek.rows.length === 0, "somebody not on the studio learns nothing", JSON.stringify(peek));
  await root();
  await asAnon();
  const anon = await attempt(`select * from public.rent_free_partners($1, $2::uuid[])`, [self.venue_business_id, [self.business_id]]);
  check(!anon.ok, "a stranger signed out cannot call it", anon.err || "it went through");
  await root();

  // 3 · no rent payment between your own businesses (a lump sum)
  await as(owner.user_id);
  const lump = await attempt(`select public.record_rent_amount($1, $2, 500, 'cash', 'done', null, null, null)`, [self.business_id, self.venue_business_id]);
  check(!lump.ok && /your own rooms are free/.test(lump.err), "a rent payment to your own studio is refused", lump.err || "it went through");

  // 4 · no price set for your own page
  const setSelf = await attempt(`select public.set_venue_rent($1, 300)`, [self.id]);
  check(!setSelf.ok && /uses your rooms free/.test(setSelf.err), "the studio cannot price its owner's own page's class", setSelf.err || "it went through");
  await root();

  // 6 · a room priced later prices its unpriced classes — not the owner's own
  const room = await one(`select c.room_id from public.classes c where c.id = $1`, [self.id]);
  await c.query("savepoint room");
  const otherInRoom = await one(`select c.id from public.classes c where c.room_id = $1 and c.venue_status = 'accepted' and c.deleted_at is null
      and not public.businesses_share_an_owner(c.business_id, c.venue_business_id) and c.business_id <> c.venue_business_id limit 1`, [room.room_id]);
  if (otherInRoom) await c.query(`update public.classes set venue_rent_inr = null where id = $1`, [otherInRoom.id]);
  await c.query(`update public.rooms set rent_inr = coalesce(rent_inr, 0) + 1 where id = $1`, [room.room_id]);
  const after = await one(`select (select venue_rent_inr from public.classes where id = $1) self_rent, (select rent_inr from public.rooms where id = $2) room_rent`, [self.id, room.room_id]);
  const otherAfter = otherInRoom ? await one(`select venue_rent_inr from public.classes where id = $1`, [otherInRoom.id]) : null;
  check(after.self_rent === null, "re-pricing the room leaves the owner's own page free", String(after.self_rent));
  check(!otherInRoom || otherAfter.venue_rent_inr === after.room_rent, "…and prices another renter's unpriced class in it", otherInRoom ? `${otherAfter.venue_rent_inr} vs ${after.room_rent}` : "(no other renter in that room)");
  await c.query("rollback to savepoint room");
};
