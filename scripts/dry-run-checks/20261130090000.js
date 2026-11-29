// Checks for 20261130090000_money_memberships_guide — run inside the rolled-back
// transaction by scripts/dry-run-migration.js.
module.exports = async (c, { check }) => {
  const q = async (sql, args = []) => (await c.query(sql, args)).rows;
  await q(`select set_config('request.jwt.claims', '{}', true)`);
  const as = async (uid) => {
    await q(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: "authenticated" })]);
    await q(`set local role authenticated`);
  };
  const asSuper = async () => {
    await q(`reset role`);
    await q(`select set_config('request.jwt.claims', '{}', true)`);
  };
  const refused = async (sql, args, fragment) => {
    await q(`savepoint s`);
    try {
      await q(sql, args);
      await q(`rollback to savepoint s`);
      return `NOT refused`;
    } catch (e) {
      await q(`rollback to savepoint s`);
      return fragment && !String(e.message).includes(fragment) ? `refused with "${e.message}"` : true;
    }
  };

  // ── structure
  const fn = async (name) =>
    (await q(
      `select p.prosecdef d, has_function_privilege('anon', p.oid, 'execute') a, has_function_privilege('authenticated', p.oid, 'execute') u
         from pg_proc p where p.proname = $1 and p.pronamespace = 'public'::regnamespace`,
      [name]
    ))[0];
  for (const name of ["set_payee_rate", "set_venue_rent", "set_membership_scope", "set_my_guide", "class_artist_of"]) {
    const f = await fn(name);
    check(f && f.d && !f.a && f.u, `${name}: definer, authenticated, not anon`, JSON.stringify(f));
  }
  for (const name of ["membership_pass_copies_scope", "guard_membership_use_scope", "class_booking_notes_teacher"]) {
    const f = await fn(name);
    check(f && !f.a && !f.u, `${name}: no client role`, JSON.stringify(f));
  }
  const [anonN] = await q(
    `select count(*)::int n from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')`
  );
  check(anonN.n === 40, "anon's executable set unchanged at 40", `(${anonN.n})`);
  const [pols] = await q(`select count(*)::int n from pg_policies where schemaname='public'`);
  check(pols.n === 122, "public policies 121 → 122 (the rates table's one)", `(${pols.n})`);
  const [rates] = await q(
    `select c.relrowsecurity rls, has_table_privilege('anon','public.business_payee_rates','select') an,
            has_table_privilege('authenticated','public.business_payee_rates','insert') ins
       from pg_class c where c.oid='public.business_payee_rates'::regclass`
  );
  check(rates.rls && !rates.an && !rates.ins, "business_payee_rates: RLS on, anon nothing, no client insert", JSON.stringify(rates));
  const [g] = await q(`select has_column_privilege('authenticated','public.profiles','guide','select') s,
                              has_column_privilege('anon','public.profiles','guide','select') a,
                              has_column_privilege('authenticated','public.profiles','phone','select') ph`);
  check(g.s && !g.a && !g.ph, "profiles.guide readable signed in, not anon; phone still hidden", JSON.stringify(g));
  const [cancel] = await q(`select pg_get_functiondef('public._cancel_one_class_booking(uuid,uuid,uuid,text,boolean)'::regprocedure) d`);
  check(cancel.d.includes("teacher_at_booking") && cancel.d.includes("p_called_off then 'pending'"), "_cancel_one_class_booking: the teacher clause added, the refund rule intact");
  const [rule] = await q(`select count(*)::int n from public.classes where memberships_rule <> case when allows_studio_memberships then 'matching' else 'off' end`);
  check(rule.n === 0, "memberships_rule agrees with the switch on every row");

  // ── behaviour: the guide
  const [someone] = await q(`select id from public.profiles where deleted_at is null order by created_at limit 1`);
  await as(someone.id);
  await q(`select public.set_my_guide('seen:pulse','1')`);
  await q(`select public.set_my_guide('off','1')`);
  await asSuper();
  const [gd] = await q(`select guide from public.profiles where id=$1`, [someone.id]);
  check(gd.guide["seen:pulse"] === "1" && gd.guide.off === "1", "set_my_guide writes the caller's own row", JSON.stringify(gd.guide));
  await as(someone.id);
  check((await refused(`select public.set_my_guide('Bad Key!','1')`, [], "guide key")) === true, "a bad guide key is refused");
  await asSuper();

  // ── behaviour: a payee rate
  const [own] = await q(
    `select bm.business_id b, bm.user_id u from public.business_members bm join public.businesses b on b.id = bm.business_id
      where bm.member_role='owner' and bm.deleted_at is null and b.deleted_at is null and b.type='studio' limit 1`
  );
  const [other] = await q(`select id from public.profiles where deleted_at is null and id <> $1 limit 1`, [own.u]);
  await as(own.u);
  await q(`select public.set_payee_rate($1,$2,900)`, [own.b, other.id]);
  await q(`select public.set_payee_rate($1,$2,1100)`, [own.b, other.id]);
  const rr = await q(`select rate_inr from public.business_payee_rates where business_id=$1 and user_id=$2 and deleted_at is null`, [own.b, other.id]);
  check(rr.length === 1 && rr[0].rate_inr === 1100, "an owner sets a rate; a second set replaces it (one live row, read under RLS)", JSON.stringify(rr));
  check((await refused(`select public.set_payee_rate($1,$2,200000)`, [own.b, other.id], "₹")) === true, "a rate over ₹1,00,000 is refused");
  await as(other.id);
  const mine = await q(`select rate_inr from public.business_payee_rates where business_id=$1 and deleted_at is null`, [own.b]);
  check(mine.length === 1 && mine[0].rate_inr === 1100, "the person reads their own rate", JSON.stringify(mine));
  check((await refused(`select public.set_payee_rate($1,$2,1)`, [own.b, other.id], "owner")) === true, "somebody else cannot set a rate");
  await asSuper();

  // ── behaviour: rent needs an accepted venue run by the caller
  const [vc] = await q(
    `select c.id, c.venue_business_id v from public.classes c where c.deleted_at is null and c.venue_status='accepted' limit 1`
  );
  if (vc) {
    const [vr] = await q(`select user_id u from public.business_members where business_id=$1 and member_role in ('owner','manager') and deleted_at is null limit 1`, [vc.v]);
    await as(vr.u);
    await q(`select public.set_venue_rent($1, 400)`, [vc.id]);
    await asSuper();
    const [rent] = await q(`select venue_rent_inr r from public.classes where id=$1`, [vc.id]);
    check(rent.r === 400, "the venue's runner sets ₹400 a session", JSON.stringify(rent));
    await as(other.id);
    check((await refused(`select public.set_venue_rent($1, 1)`, [vc.id], "studio")) === true, "a stranger cannot set rent");
    await asSuper();
  } else {
    check(true, "(no accepted venue class on production — rent behaviour skipped)");
  }

  // ── behaviour: a pass's scope is copied and enforced
  const [pass] = await q(
    `select p.id, p.membership_id m, p.user_id u from public.membership_passes p
      where p.deleted_at is null and p.status='active' limit 1`
  );
  const [anyClass] = await q(`select c.id, c.style from public.classes c where c.deleted_at is null limit 1`);
  const [sess] = await q(`select id from public.class_sessions where class_id=$1 limit 1`, [anyClass.id]);
  if (pass && sess) {
    await q(`update public.membership_passes set styles = array['Nonexistent Style'] where id=$1`, [pass.id]);
    const [bk] = await q(
      `insert into public.class_bookings (session_id, class_id, business_id, attendee_name, created_by, updated_by)
       select $1, c.id, c.business_id, 'Dry Run', $2, $2 from public.classes c where c.id=$3 returning id`,
      [sess.id, pass.u, anyClass.id]
    );
    const r = await refused(
      `insert into public.membership_uses (pass_id, membership_id, class_booking_id, class_id, session_id, user_id, units, created_by, updated_by)
       values ($1,$2,$3,$4,$5,$6,1,$6,$6)`,
      [pass.id, pass.m, bk.id, anyClass.id, sess.id, pass.u],
      "This pass covers"
    );
    check(r === true, "a pass for another style is refused in words", String(r));
  } else {
    check(true, "(no active pass on production — scope behaviour skipped)");
  }
  await q(`update public.memberships set styles = array['Kathak'] where id = (select id from public.memberships where deleted_at is null limit 1)`);
  const [m1] = await q(`select id, business_id from public.memberships where styles = array['Kathak'] limit 1`);
  if (m1) {
    const [buyer] = await q(`select id from public.profiles where deleted_at is null limit 1`);
    const [np] = await q(
      `insert into public.membership_passes (membership_id, business_id, user_id, price_inr, unit, units_total, created_by, updated_by)
       values ($1,$2,$3,0,'hours',1,$3,$3) returning styles`,
      [m1.id, m1.business_id, buyer.id]
    );
    check(np.styles.length === 1 && np.styles[0] === "Kathak", "a new pass copies the membership's styles", JSON.stringify(np));
  }

  // ── behaviour: a booking notes its teacher
  const [taught] = await q(
    `select k.class_id, k.user_id from public.class_people k join public.classes c on c.id=k.class_id
      where k.kind='artist' and k.status='confirmed' and k.deleted_at is null and c.deleted_at is null limit 1`
  );
  if (taught) {
    const [s2] = await q(`select id from public.class_sessions where class_id=$1 limit 1`, [taught.class_id]);
    const [b2] = await q(
      `insert into public.class_bookings (session_id, class_id, business_id, attendee_name, created_by, updated_by)
       select $1, c.id, c.business_id, 'Dry Run Two', $2, $2 from public.classes c where c.id=$3 returning teacher_at_booking t`,
      [s2.id, taught.user_id, taught.class_id]
    );
    check(b2.t === taught.user_id, "a new booking records the confirmed teacher", JSON.stringify(b2));
  }
};
