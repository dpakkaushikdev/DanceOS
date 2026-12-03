// Checks for 20261203090000_a_routine_can_be_liked — run inside the rolled-back
// transaction by scripts/dry-run-migration.js.
module.exports = async (c, { check }) => {
  const q = async (sql, args = []) => (await c.query(sql, args)).rows;
  await q(`select set_config('request.jwt.claims', '{}', true)`);
  const as = async (uid) => {
    await q(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: "authenticated" })]);
    await q(`set local role authenticated`);
  };
  const asAnon = async () => {
    await q(`select set_config('request.jwt.claims', '{"role":"anon"}', true)`);
    await q(`set local role anon`);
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

  // 1. the table: RLS on, one policy, select-only to authenticated, nothing to anon
  const [t] = await q(
    `select c.relrowsecurity rls,
            (select count(*)::int from pg_policies p where p.schemaname='public' and p.tablename='routine_likes') pol,
            has_table_privilege('authenticated','public.routine_likes','select') aus,
            has_table_privilege('authenticated','public.routine_likes','insert') aui,
            has_table_privilege('anon','public.routine_likes','select') ans
       from pg_class c where c.oid = 'public.routine_likes'::regclass`
  );
  check(t && t.rls && t.pol === 1 && t.aus && !t.aui && !t.ans, "routine_likes: RLS on, one policy, select-only, no anon", JSON.stringify(t));

  // 2. no audit FK into auth.users
  const [fk] = await q(
    `select count(*)::int n from pg_constraint where conrelid='public.routine_likes'::regclass and contype='f' and confrelid='auth.users'::regclass`
  );
  check(fk.n === 0, "no foreign key into auth.users");

  // 3. the doors
  const fn = async (name) =>
    (await q(
      `select p.prosecdef d, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') u
         from pg_proc p where p.proname = $1 and p.pronamespace = 'public'::regnamespace`,
      [name]
    ))[0];
  const set = await fn("set_routine_like");
  check(set && set.d && !set.a && set.u, "set_routine_like: definer, authenticated only");
  const cnt = await fn("routine_like_counts");
  check(cnt && cnt.d && cnt.a && cnt.u, "routine_like_counts: definer, anon and authenticated");
  const vis = await fn("routine_is_visible_to_me");
  check(vis && vis.d && !vis.a && !vis.u, "routine_is_visible_to_me: no client role");

  // 4. anon's executable set grows by exactly one; policies by exactly one
  const [anonN] = await q(
    `select count(*)::int n from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')`
  );
  check(anonN.n === 41, "anon's executable set 40 -> 41 (routine_like_counts)", `(${anonN.n})`);

  // ── a world: a routine on a published class of a listed business, and one that is not
  const [pub] = await q(
    `select r.id, r.owner_id from public.routines r
      where r.deleted_at is null and public.routine_is_on_a_public_class(r.id) limit 1`
  );
  check(Boolean(pub), "a public routine exists to test with");
  if (!pub) return;
  const people = await q(
    `select p.id from public.profiles p where p.deleted_at is null and p.id <> $1 order by p.created_at limit 2`,
    [pub.owner_id]
  );
  const a = people[0].id;
  const b = people[1].id;
  const [priv] = await q(
    `insert into public.routines (owner_id, title, style, level, status, created_by, updated_by)
     values ($1, 'Dry Private Routine', 'Hip-Hop', 'all', 'draft', $1, $1) returning id`,
    [pub.owner_id]
  );

  // 5. a person likes a public routine; twice is one like
  await as(a);
  await q(`select public.set_routine_like($1, true)`, [pub.id]);
  await q(`select public.set_routine_like($1, true)`, [pub.id]);
  let [r] = await q(`select * from public.routine_like_counts($1)`, [[pub.id]]);
  const base = r.likes;
  check(r && r.liked === true && base >= 1, "liked, and liking twice is one like", JSON.stringify(r));

  // 6. a second person moves the count; the first cannot read their row
  await as(b);
  await q(`select public.set_routine_like($1, true)`, [pub.id]);
  [r] = await q(`select * from public.routine_like_counts($1)`, [[pub.id]]);
  check(r.likes === base + 1 && r.liked === true, "a second like moves the count", JSON.stringify(r));
  const seen = await q(`select user_id from public.routine_likes where routine_id=$1`, [pub.id]);
  check(seen.length === 1 && seen[0].user_id === b, "a person reads only their own like row", JSON.stringify(seen));

  // 7. unlike soft-deletes; liking again is a fresh live row
  await q(`select public.set_routine_like($1, false)`, [pub.id]);
  [r] = await q(`select * from public.routine_like_counts($1)`, [[pub.id]]);
  check(r.likes === base && r.liked === false, "unlike takes the count back", JSON.stringify(r));
  await asService();
  const [dead] = await q(`select count(*)::int n from public.routine_likes where routine_id=$1 and user_id=$2 and deleted_at is not null`, [pub.id, b]);
  check(dead.n === 1, "unlike is a soft delete");

  // 8. the owner cannot like their own; a private routine is closed to a stranger
  await as(pub.owner_id);
  const own = await refusal(`select public.set_routine_like($1, true)`, [pub.id], "s1");
  check(/own routine/.test(own), "the owner cannot like their own routine", own);
  await as(a);
  const closed = await refusal(`select public.set_routine_like($1, true)`, [priv.id], "s2");
  check(/not open to you/.test(closed), "a private routine is refused in words", closed);
  const none = await q(`select * from public.routine_like_counts($1)`, [[priv.id]]);
  check(none.length === 0, "counts say nothing about a routine the caller cannot see");

  // 9. no direct writes
  const ins = await refusal(`insert into public.routine_likes (routine_id, user_id) values ($1, $2)`, [pub.id, a], "s3");
  check(/permission denied/.test(ins), "a direct insert is refused", ins);

  // 10. anon reads counts of a public routine, cannot like, cannot read rows
  await asAnon();
  const [an] = await q(`select * from public.routine_like_counts($1)`, [[pub.id]]);
  check(an && an.likes === base && an.liked === false, "anon reads the public count", JSON.stringify(an));
  const anLike = await refusal(`select public.set_routine_like($1, true)`, [pub.id], "s4");
  check(/permission denied/.test(anLike), "anon cannot like", anLike);
  const anRows = await refusal(`select * from public.routine_likes`, [], "s5");
  check(/permission denied/.test(anRows), "anon cannot read like rows", anRows);
  await asService();
};
