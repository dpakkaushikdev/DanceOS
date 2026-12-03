-- A MEMBER CAN LEAVE, AND THE LAST VISITING-FACULTY SEAT FOLDS INTO FACULTY
-- (4 Dec 2026). The user: "implement whatever you suggested".
--
-- 1 · leave_business(p_business_id). Until today a seat could only be ended by
--     the business's OWNER (remove_business_member refuses anybody else), so a
--     dancer or an artist on a studio's team had no way off it. This is the
--     same act, done by the person themselves: their own live seat only, never
--     an owner's (an owner hands the business over first), and their claims on
--     that business's classes go with the seat — exactly what the owner's door
--     does. The owners are told.
--
-- 2 · Visiting faculty is no longer handed out (C211), and exactly ONE live seat
--     still carries the word. It becomes Faculty ('trainer'), which is what it
--     has meant since R82. The CHECK keeps 'visiting_faculty' so deleted and
--     historical rows stay valid. Nothing else moves.
--
-- No begin/commit (Rule 18): db push wraps the file.

create or replace function public.leave_business(p_business_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_user uuid := auth.uid();
  v_member public.business_members;
  v_name text;
begin
  if v_user is null then
    raise exception 'not authenticated';
  end if;

  select * into v_member from public.business_members m
  where m.business_id = p_business_id and m.user_id = v_user and m.deleted_at is null;
  if v_member.id is null then
    raise exception 'you are not on this team';
  end if;
  if v_member.member_role = 'owner' then
    raise exception 'an owner cannot leave their own business — hand it over first';
  end if;

  update public.business_members
    set deleted_at = now(), updated_by = v_user
    where id = v_member.id;

  update public.class_people
    set deleted_at = now(), updated_by = v_user
    where business_id = p_business_id
      and user_id = v_user
      and deleted_at is null;

  select p.full_name into v_name from public.profiles p where p.id = v_user;
  perform public.notify_business_owners(
    p_business_id, 'people',
    coalesce(v_name, 'Somebody') || ' left your team',
    'They are no longer on the team.',
    '/business/' || p_business_id::text || '/staff'
  );
end;
$function$;

revoke all on function public.leave_business(uuid) from public, anon;
grant execute on function public.leave_business(uuid) to authenticated, service_role;

update public.business_members
  set member_role = 'trainer'
  where member_role = 'visiting_faculty'
    and deleted_at is null;
