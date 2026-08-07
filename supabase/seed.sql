-- Together local seed
--
-- This file is intentionally safe to rerun and never inserts directly into
-- auth.users. If at least one real/local auth user already has a profile, that
-- earliest profile owns a small welcome community. With no users, seeding is a
-- no-op; create an account through Supabase Auth, then execute this file to
-- materialize the sample rows.

do $$
declare
  seed_owner_id uuid;
  seed_group_id constant uuid := '00000000-0000-4000-8000-000000001001';
  seed_general_channel_id constant uuid := '00000000-0000-4000-8000-000000001101';
  seed_announcements_channel_id constant uuid := '00000000-0000-4000-8000-000000001102';
  seed_post_id constant uuid := '00000000-0000-4000-8000-000000001201';
begin
  select p.id
  into seed_owner_id
  from public.profiles as p
  order by p.created_at, p.id
  limit 1;

  if seed_owner_id is null then
    raise notice 'Together seed skipped: create an Auth user first; no auth.users rows were hard-coded.';
    return;
  end if;

  insert into public.groups (
    id, name, icon, description, created_by, is_private
  )
  values (
    seed_group_id,
    'Together Welcome',
    'https://picsum.photos/id/20/400/400',
    'A seeded public group for safely exercising Together locally.',
    seed_owner_id,
    false
  )
  on conflict do nothing;

  -- If the deterministic group was already present, always use its real owner.
  seed_owner_id := null;
  select g.created_by
  into seed_owner_id
  from public.groups as g
  where g.id = seed_group_id;

  if seed_owner_id is null then
    raise notice 'Together seed skipped: the welcome group name is already in use.';
    return;
  end if;

  insert into public.channels (id, group_id, name, type)
  values
    (seed_general_channel_id, seed_group_id, 'general', 'text'),
    (seed_announcements_channel_id, seed_group_id, 'announcements', 'text')
  on conflict do nothing;

  insert into public.group_members (group_id, user_id, role)
  values (seed_group_id, seed_owner_id, 'owner')
  on conflict (group_id, user_id) do update set role = excluded.role;

  insert into public.posts (id, author_id, content)
  values (
    seed_post_id,
    seed_owner_id,
    'Welcome to Together! This post was created by the idempotent local seed.'
  )
  on conflict (id) do nothing;

  raise notice 'Together seed ready for profile %.', seed_owner_id;
end;
$$;
