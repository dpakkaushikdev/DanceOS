// Checks for 20261129090000_a_reminder_when_you_want_it — run inside the
// rolled-back transaction by scripts/dry-run-migration.js.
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

  // 1. the column, its default and its check
  const [col] = await q(
    `select column_default d, is_nullable n from information_schema.columns
      where table_schema='public' and table_name='notification_prefs' and column_name='remind_minutes'`
  );
  check(col && col.d === "120" && col.n === "NO", "notification_prefs.remind_minutes, not null, default 120", JSON.stringify(col));

  // 2. the ledger: RLS on, no policy, no client grant
  const [led] = await q(
    `select c.relrowsecurity rls,
            (select count(*)::int from pg_policies p where p.schemaname='public' and p.tablename='class_session_reminders') pol,
            has_table_privilege('authenticated','public.class_session_reminders','select') au,
            has_table_privilege('anon','public.class_session_reminders','select') an
       from pg_class c where c.oid = 'public.class_session_reminders'::regclass`
  );
  check(led && led.rls && led.pol === 0 && !led.au && !led.an, "class_session_reminders: RLS on, no policy, no client read", JSON.stringify(led));

  // 3. the doors
  const fn = async (name, nargs) =>
    (await q(
      `select p.prosecdef d, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') u
         from pg_proc p where p.proname = $1 and p.pronamespace = 'public'::regnamespace and p.pronargs = $2`,
      [name, nargs]
    ))[0];
  const door = await fn("set_my_reminder_minutes", 1);
  check(door && door.d && !door.a && door.u, "set_my_reminder_minutes: definer, authenticated, not anon");
  const rem = await fn("remind_upcoming_sessions", 0);
  check(rem && rem.d && !rem.a && !rem.u, "remind_upcoming_sessions: definer, no client role");
  const [overloads] = await q(`select count(*)::int n from pg_proc where proname='remind_upcoming_sessions' and pronamespace='public'::regnamespace`);
  check(overloads.n === 1, "remind_upcoming_sessions has one signature");

  // 4. anon's set and the policy count are unchanged
  const [anonN] = await q(
    `select count(*)::int n from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')`
  );
  check(anonN.n === 40, "anon's executable set unchanged at 40", `(${anonN.n})`);
  const [pols] = await q(`select count(*)::int n from pg_policies where schemaname='public'`);
  check(pols.n === 121, "public policies unchanged at 121 (measured; the migration adds none)", `(${pols.n})`);

  // 5. the cron job is every 5 minutes (if pg_cron is there)
  const cron = await q(`select schedule from cron.job where jobname='class-reminders'`).catch(() => []);
  check(cron.length === 1 && cron[0].schedule === "*/5 * * * *", "class-reminders runs every 5 minutes", JSON.stringify(cron));

  // ── a world: a published class of a real business starting in 50 minutes,
  //    a learner booked, a teacher confirmed
  const [biz] = await q(
    `select b.id, m.user_id owner from public.businesses b
       join public.business_members m on m.business_id = b.id and m.member_role='owner' and m.deleted_at is null
      where b.deleted_at is null and b.type='studio' limit 1`
  );
  const people = await q(
    `select p.id from public.profiles p where p.deleted_at is null and p.id <> $1 order by p.created_at limit 2`,
    [biz.owner]
  );
  const learner = people[0].id;
  const teacher = people[1].id;
  const [cls] = await q(
    `insert into public.classes (business_id, title, style, level, price_inr, capacity, status, created_by, updated_by)
     values ($1, 'Dry Reminder Class', 'Hip-Hop', 'all', 0, 20, 'draft', $2, $2) returning id, share_slug`,
    [biz.id, biz.owner]
  );
  const [ses] = await q(
    `insert into public.class_sessions (class_id, business_id, starts_at, ends_at, created_by, updated_by)
     values ($1, $2, now() + interval '50 minutes', now() + interval '110 minutes', $3, $3) returning id`,
    [cls.id, biz.id, biz.owner]
  );
  await q(
    `insert into public.class_people (class_id, business_id, user_id, kind, status, created_by, updated_by)
     values ($1, $2, $3, 'artist', 'confirmed', $4, $4)`,
    [cls.id, biz.id, teacher, biz.owner]
  );
  await q(`update public.classes set status='published' where id=$1`, [cls.id]);
  await q(
    `insert into public.class_bookings (session_id, class_id, business_id, user_id, status, created_by, updated_by)
     values ($1, $2, $3, $4, 'enrolled', $4, $4)`,
    [ses.id, cls.id, biz.id, learner]
  );

  // 6. the learner switches reminders to 30 minutes — 50 minutes ahead is not yet
  await as(learner);
  const [setR] = await q(`select public.set_my_reminder_minutes(30) v`);
  check(setR.v === 30, "a person sets 30 minutes through the door");
  let refused = "";
  await q(`savepoint s1`);
  try { await q(`select public.set_my_reminder_minutes(45)`); } catch (e) { refused = e.message; }
  await q(`rollback to savepoint s1`);
  check(/offered/.test(refused), "45 minutes is refused in words", refused);
  await asService();
  await q(`insert into public.notification_prefs (user_id, created_by, updated_by) values ($1,$1,$1) on conflict do nothing`, [teacher]);

  const before = async (uid) =>
    (await q(`select count(*)::int n from public.notifications where user_id=$1 and title like 'Dry Reminder Class starts%'`, [uid]))[0].n;
  await q(`select public.remind_upcoming_sessions()`);
  check((await before(learner)) === 0, "30-minute person is NOT reminded 50 minutes ahead");
  check((await before(teacher)) === 1, "the teacher at the default 2 hours IS reminded");
  const [tn] = await q(`select href, title from public.notifications where user_id=$1 and title like 'Dry Reminder Class starts%'`, [teacher]);
  check(tn && tn.href.endsWith("?open=scan") && /running it/.test(tn.title), "the teacher's reminder opens the scanner", JSON.stringify(tn));

  // 7. once only
  await q(`select public.remind_upcoming_sessions()`);
  check((await before(teacher)) === 1, "a second run sends the teacher nothing");

  // 8. the learner moves to an hour: 50 minutes ahead is inside it now (a
  //    published session cannot be moved, so the lead moves instead)
  await as(learner);
  await q(`select public.set_my_reminder_minutes(60)`);
  await asService();
  await q(`select public.remind_upcoming_sessions()`);
  check((await before(learner)) === 1, "at an hour, the learner is reminded 50 minutes ahead");
  const [ln] = await q(`select href, body from public.notifications where user_id=$1 and title like 'Dry Reminder Class starts%'`, [learner]);
  check(ln && !ln.href.includes("open=scan") && /minutes/.test(ln.body), "a learner's reminder opens the class, says the minutes", JSON.stringify(ln));

  // 9. off means off
  await as(teacher);
  await q(`select public.set_my_reminder_minutes(0)`);
  await asService();
  await q(`delete from public.class_session_reminders where session_id=$1 and user_id=$2`, [ses.id, teacher]);
  await q(`select public.remind_upcoming_sessions()`);
  check((await before(teacher)) === 1, "0 = off: no new reminder for the teacher");

  // 10. a client cannot read the ledger
  await as(learner);
  let denied = "";
  await q(`savepoint s2`);
  try { await q(`select * from public.class_session_reminders`); } catch (e) { denied = e.message; }
  await q(`rollback to savepoint s2`);
  check(/permission denied/.test(denied), "a signed-in person cannot read the ledger", denied);
  await asService();
};
