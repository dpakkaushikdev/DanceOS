// Checks for 20261204090000_a_member_can_leave_and_visiting_faculty_folds — run
// inside the rolled-back transaction by scripts/dry-run-migration.js.
module.exports = async (c, { check }) => {
  const q = async (sql, args = []) => (await c.query(sql, args)).rows;
  await q(`select set_config('request.jwt.claims', '{}', true)`);
  const as = async (uid) => {
    await q(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: "authenticated" })]);
    await q(`set local role authenticated`);
  };
  const asService = async () => {
    await q(`reset role`);
    await q(`select set_config('request.jwt.claims', '{}', true)`);
  };
  const refusal = async (sql, args, sp) => {
    let msg = "";
    await q(`savepoint ${sp}`);
    try { await q(sql, args); } catch (e) { msg = e.message; }
    await q(`rollback to savepoint ${sp}`);
    return msg;
  };

  // 1. the door: definer, authenticated yes, anon no
  const [f] = await q(
    `select p.prosecdef d, has_function_privilege('anon', p.oid, 'execute') a,
            has_function_privilege('authenticated', p.oid, 'execute') u
       from pg_proc p where p.proname = 'leave_business' and p.pronamespace = 'public'::regnamespace`
  );
  check(f && f.d && f.u && !f.a, "leave_business: definer, authenticated only", JSON.stringify(f));

  // 2. the fold: no live visiting_faculty seat left, the one seat is Faculty, CHECK unchanged
  const [vf] = await q(`select count(*)::int n from public.business_members where member_role='visiting_faculty' and deleted_at is null`);
  check(vf.n === 0, "no live visiting_faculty seat");
  const [sh] = await q(`select member_role from public.business_members where id='93ebbf6f-6b30-4a20-b76a-aed8ad70cf27'`);
  check(sh && sh.member_role === "trainer", "Shashank Hota's seat at 11ft down is now Faculty (trainer)", JSON.stringify(sh));
  const [ck] = await q(`select pg_get_constraintdef(oid) d from pg_constraint where conname='business_members_member_role_check'`);
  check(ck.d.includes("visiting_faculty"), "the CHECK still admits visiting_faculty for history");

  // 3. a real non-owner seat leaves
  const [seat] = await q(
    `select m.business_id, m.user_id from public.business_members m
       join public.businesses b on b.id = m.business_id and b.deleted_at is null
       join public.profiles p on p.id = m.user_id and p.deleted_at is null
      where m.deleted_at is null and m.member_role <> 'owner'
      order by m.created_at limit 1`
  );
  check(!!seat, "found a live non-owner seat to plant against");
  if (!seat) return;
  await q(
    `insert into public.class_people (class_id, business_id, user_id, kind, status, created_by, updated_by)
     select c.id, c.business_id, $2, 'assistant', 'confirmed', $2, $2 from public.classes c
      where c.business_id = $1 and c.deleted_at is null
        and not exists (select 1 from public.class_people k where k.class_id=c.id and k.user_id=$2 and k.deleted_at is null)
      limit 1`,
    [seat.business_id, seat.user_id]
  ).catch(() => null);
  const [before] = await q(`select count(*)::int n from public.class_people where business_id=$1 and user_id=$2 and deleted_at is null`, [seat.business_id, seat.user_id]);

  // a stranger to that business is refused in words
  const [stranger] = await q(
    `select p.id from public.profiles p where p.deleted_at is null
       and not exists (select 1 from public.business_members m where m.business_id=$1 and m.user_id=p.id and m.deleted_at is null)
      limit 1`,
    [seat.business_id]
  );
  await as(stranger.id);
  const r1 = await refusal(`select public.leave_business($1)`, [seat.business_id], "sp1");
  await asService();
  check(r1.includes("not on this team"), "a stranger is refused", r1);

  // an owner is refused
  const [owner] = await q(`select user_id from public.business_members where business_id=$1 and member_role='owner' and deleted_at is null limit 1`, [seat.business_id]);
  await as(owner.user_id);
  const r2 = await refusal(`select public.leave_business($1)`, [seat.business_id], "sp2");
  await asService();
  check(r2.includes("owner cannot leave"), "an owner is refused", r2);

  // the member leaves
  await as(seat.user_id);
  await q(`select public.leave_business($1)`, [seat.business_id]);
  await asService();
  const [gone] = await q(`select count(*)::int n from public.business_members where business_id=$1 and user_id=$2 and deleted_at is null`, [seat.business_id, seat.user_id]);
  check(gone.n === 0, "their seat is soft-deleted");
  const [claims] = await q(`select count(*)::int n from public.class_people where business_id=$1 and user_id=$2 and deleted_at is null`, [seat.business_id, seat.user_id]);
  check(claims.n === 0, `their claims on that business went with the seat (${before.n} → 0)`);
  const [kept] = await q(`select count(*)::int n from public.business_members where business_id=$1 and user_id=$2 and deleted_at is not null`, [seat.business_id, seat.user_id]);
  check(kept.n >= 1, "the row is kept as history (soft delete)");
  const [note] = await q(
    `select count(*)::int n from public.notifications where user_id=$1 and title like '% left your team' and created_at >= now() - interval '1 minute'`,
    [owner.user_id]
  );
  check(note.n >= 1, "the owner is told");

  // leaving twice is refused, not a silent success
  await as(seat.user_id);
  const r3 = await refusal(`select public.leave_business($1)`, [seat.business_id], "sp3");
  await asService();
  check(r3.includes("not on this team"), "leaving again is refused", r3);
};
