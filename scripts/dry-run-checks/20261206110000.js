/* Checks for 20261206110000_crew_routines_and_live_routines_on_profiles.sql — run
   inside the dry run's transaction (scripts/dry-run-migration.js); every write
   sits in a savepoint and the whole run is rolled back. */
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
  const SAVE = `select (public.save_routine(null, $1, 'Hip-Hop', 'all', null, null, false, null, $2, $3)).id id`;

  // a live crew with a confirmed member who is not its leader
  const crew = await one(`select c.id, c.leader_id from public.crews c where c.deleted_at is null and c.leader_id is not null
      and exists (select 1 from public.crew_members m where m.crew_id = c.id and m.status = 'confirmed' and m.user_id <> c.leader_id) limit 1`);
  const member = await one(`select m.user_id from public.crew_members m where m.crew_id = $1 and m.status = 'confirmed' and m.user_id <> $2 limit 1`, [crew.id, crew.leader_id]);

  // the leader adds a live and a draft crew routine
  await as(crew.leader_id);
  const live = await attempt(SAVE, ["Crew live", "live", crew.id]);
  const draft = await attempt(SAVE, ["Crew draft", "draft", crew.id]);
  check(live.ok && draft.ok, "the crew's leader adds crew routines", live.err || draft.err);
  const liveId = live.rows?.[0]?.id, draftId = draft.rows?.[0]?.id;

  // a member may not
  await root();
  await as(member.user_id);
  const byMember = await attempt(SAVE, ["Not mine", "live", crew.id]);
  check(!byMember.ok && /only the crew's leader/.test(byMember.err), "a member cannot add a crew routine", byMember.err || "it went through");
  const editByMember = await attempt(`select public.save_routine($1, 'x', 'Hip-Hop', 'all', null, null, false, null, 'live', null)`, [liveId]);
  check(!editByMember.ok, "…nor edit one", editByMember.err || "it went through");

  // what each reader sees
  await root();
  await asAnon();
  const anonLive = await attempt(`select id from public.routines where id = $1`, [liveId]);
  const anonDraft = await attempt(`select id from public.routines where id = $1`, [draftId]);
  check(anonLive.rows?.length === 1, "a stranger reads a LIVE crew routine", JSON.stringify(anonLive));
  check(anonDraft.rows?.length === 0, "…but not a draft", JSON.stringify(anonDraft));
  await root();
  await as(member.user_id);
  const memberDraft = await attempt(`select id from public.routines where id = $1`, [draftId]);
  check(memberDraft.rows?.length === 0, "a member does not read the crew's draft", JSON.stringify(memberDraft));
  await root();
  await as(crew.leader_id);
  const leaderDraft = await attempt(`select id from public.routines where id = $1`, [draftId]);
  check(leaderDraft.rows?.length === 1, "the leader reads the crew's draft", JSON.stringify(leaderDraft));

  // likes follow the same rule
  await root();
  await as(member.user_id);
  const like = await attempt(`select public.set_routine_like($1, true)`, [liveId]);
  check(like.ok, "a member can like a live crew routine", like.err);
  const likeDraft = await attempt(`select public.set_routine_like($1, true)`, [draftId]);
  check(!likeDraft.ok, "…but not a draft", likeDraft.err || "it went through");
  const counts = await attempt(`select likes from public.routine_like_counts(array[$1::uuid])`, [liveId]);
  check(counts.rows?.[0]?.likes === 1, "the like is counted", JSON.stringify(counts.rows));

  // "Yours" leaves the crew's routines out
  await root();
  await as(crew.leader_id);
  const mine = await attempt(`select id from public.my_routines() where id = any($1::uuid[])`, [[liveId, draftId]]);
  check(mine.rows?.length === 0, "the leader's own Routines desk does not list the crew's", JSON.stringify(mine.rows));

  // the leader removes one
  const del = await attempt(`select public.delete_routine($1)`, [draftId]);
  check(del.ok, "the leader removes a crew routine", del.err);
  await root();

  // an ARTIST's live routine is public now; a non-artist's is not
  const artist = await one(`select s.user_id from public.subscriptions s where s.kind = 'artist' and public.subscription_has_access(s) limit 1`);
  if (artist) {
    await as(artist.user_id);
    const a = await attempt(SAVE, ["Artist live", "live", null]);
    const ad = await attempt(SAVE, ["Artist draft", "draft", null]);
    await root();
    await asAnon();
    const aLive = await attempt(`select id from public.routines where id = $1`, [a.rows?.[0]?.id]);
    const aDraft = await attempt(`select id from public.routines where id = $1`, [ad.rows?.[0]?.id]);
    check(aLive.rows?.length === 1 && aDraft.rows?.length === 0, "an artist's LIVE routine is public; their draft is not", `${JSON.stringify(aLive.rows)} ${JSON.stringify(aDraft.rows)}`);
    await root();
  } else check(true, "(no artist on live to probe)");
  const plain = await one(`select p.id from public.profiles p where p.deleted_at is null
      and not exists (select 1 from public.artist_ids(array[p.id])) limit 1`);
  await as(plain.id);
  const p = await attempt(SAVE, ["Plain live", "live", null]);
  await root();
  await asAnon();
  const pLive = await attempt(`select id from public.routines where id = $1`, [p.rows?.[0]?.id]);
  check(pLive.rows?.length === 0, "a non-artist's live routine stays private (their profile is not public)", JSON.stringify(pLive.rows));
  await root();

  // the old nine-argument call still works (PostgREST omits p_crew_id)
  const old = await one(`select count(*)::int n from pg_proc where proname = 'save_routine' and pronamespace = 'public'::regnamespace`);
  check(old.n === 1, "one save_routine, the new one (no ambiguous overload)", String(old.n));
};
