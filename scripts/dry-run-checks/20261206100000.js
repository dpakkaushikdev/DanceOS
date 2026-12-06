/* Checks for 20261206100000_the_team_member_word.sql — run inside the dry run's
   transaction (scripts/dry-run-migration.js). The staff seat's word is "Team
   member"; every other word is what it was; the function keeps its grants. */
module.exports = async (c, { check, one }) => {
  const want = { owner: "Owner", manager: "Manager", trainer: "Faculty", visiting_faculty: "Visiting faculty", assistant: "Assistant", staff: "Team member" };
  for (const [role, word] of Object.entries(want)) {
    const r = await one(`select public.member_role_word($1) w`, [role]);
    check(r.w === word, `member_role_word('${role}') = '${word}'`, r.w);
  }
  const g = await one(`select has_function_privilege('authenticated', 'public.member_role_word(text)', 'execute') a, has_function_privilege('anon', 'public.member_role_word(text)', 'execute') n`);
  check(g.a === true && g.n === false, "authenticated may call it, anon may not (grants kept)", JSON.stringify(g));
  const users = await one(`select count(*)::int n from pg_proc p where p.pronamespace = 'public'::regnamespace and pg_get_functiondef(p.oid) ilike '%member_role_word(%' and p.proname <> 'member_role_word'`);
  check(users.n >= 1, `it is still called by the invite notifier (${users.n} function${users.n === 1 ? "" : "s"})`);
};
