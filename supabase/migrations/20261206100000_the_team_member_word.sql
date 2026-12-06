-- THE `staff` SEAT IS CALLED "Team member" (6 Dec 2026). The app's word changed
-- the same day (types/staff.ts MEMBER_ROLE_WORD, the user's "great" to the simpler
-- word); the invite NOTIFICATIONS still said "As Other team member", because their
-- text comes from here, not from the app. One function, used only by
-- notify_business_invite (20261019090000, 20261020090000), so the change reaches
-- both of its sentences and nothing else. Notifications already sent are stored
-- text and keep their words. The other five words are unchanged.
-- ⚠ Rule 18: no begin/commit — `db push` wraps the file. `create or replace`
-- keeps the function's grants.
create or replace function public.member_role_word(p_role text)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  select case p_role
    when 'owner' then 'Owner'
    when 'manager' then 'Manager'
    when 'trainer' then 'Faculty'
    when 'visiting_faculty' then 'Visiting faculty'
    when 'assistant' then 'Assistant'
    else 'Team member' end;
$function$;
