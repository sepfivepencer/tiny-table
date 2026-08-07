-- Together: initial Supabase schema
--
-- This migration is the reproducible backend contract for the React client. It
-- intentionally keeps the client's synthetic DM channel IDs, while enforcing
-- membership/friendship access in RLS. Media is stored in Supabase Storage, not
-- in database rows: `${auth.uid()}/{avatars|posts|messages}/...` in `media`.

begin;

create extension if not exists pgcrypto with schema extensions;

-- Policy helper functions live outside the API-exposed public schema.
create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Core tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key,
  name text not null,
  handle text not null,
  avatar_url text,
  cover_url text,
  bio text not null default '',
  school text,
  company text,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_id_fkey
    foreign key (id) references auth.users (id) on delete cascade,
  constraint profiles_name_length_check
    check (char_length(btrim(name)) between 1 and 80),
  constraint profiles_handle_length_check
    check (char_length(handle) between 2 and 64 and left(handle, 1) = '@'),
  constraint profiles_bio_length_check
    check (char_length(bio) <= 500),
  constraint profiles_school_length_check
    check (school is null or char_length(school) <= 160),
  constraint profiles_company_length_check
    check (company is null or char_length(company) <= 160),
  constraint profiles_location_length_check
    check (location is null or char_length(location) <= 160)
);

create unique index profiles_name_unique_ci_idx
  on public.profiles (lower(name));
create unique index profiles_handle_unique_ci_idx
  on public.profiles (lower(handle));

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text,
  description text not null default '',
  created_by uuid not null,
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint groups_created_by_fkey
    foreign key (created_by) references public.profiles (id) on delete cascade,
  constraint groups_name_length_check
    check (char_length(btrim(name)) between 1 and 100),
  constraint groups_description_length_check
    check (char_length(description) <= 2000)
);

create index groups_created_by_idx on public.groups (created_by);
create index groups_created_at_idx on public.groups (created_at desc);
create unique index groups_creator_name_unique_ci_idx
  on public.groups (created_by, lower(name));

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  name text not null,
  type text not null default 'text',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint channels_group_id_fkey
    foreign key (group_id) references public.groups (id) on delete cascade,
  constraint channels_type_check check (type in ('text', 'voice')),
  constraint channels_name_length_check
    check (char_length(btrim(name)) between 1 and 80)
);

create index channels_group_id_idx on public.channels (group_id);
create unique index channels_group_name_unique_ci_idx
  on public.channels (group_id, lower(name));

create table public.group_members (
  group_id uuid not null,
  user_id uuid not null,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id),
  constraint group_members_group_id_fkey
    foreign key (group_id) references public.groups (id) on delete cascade,
  constraint group_members_user_id_fkey
    foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint group_members_role_check check (role in ('owner', 'member'))
);

create index group_members_user_id_idx
  on public.group_members (user_id, group_id);

create table public.friendships (
  user_id uuid not null,
  friend_id uuid not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint friendships_user_id_fkey
    foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint friendships_friend_id_fkey
    foreign key (friend_id) references public.profiles (id) on delete cascade,
  constraint friendships_status_check
    check (status in ('pending', 'accepted', 'rejected')),
  constraint friendships_not_self_check check (user_id <> friend_id)
);

create index friendships_friend_status_idx
  on public.friendships (friend_id, status);
create index friendships_user_status_idx
  on public.friendships (user_id, status);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null,
  content text not null default '',
  image_url text,
  video_url text,
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_author_id_fkey
    foreign key (author_id) references public.profiles (id) on delete cascade,
  constraint posts_has_content_check
    check (char_length(btrim(content)) > 0 or image_url is not null or video_url is not null),
  constraint posts_content_length_check check (char_length(content) <= 10000),
  constraint posts_likes_count_check check (likes_count >= 0),
  constraint posts_comments_count_check check (comments_count >= 0)
);

create index posts_created_at_idx on public.posts (created_at desc);
create index posts_author_created_at_idx
  on public.posts (author_id, created_at desc);

create table public.post_likes (
  post_id uuid not null,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id),
  constraint post_likes_post_id_fkey
    foreign key (post_id) references public.posts (id) on delete cascade,
  constraint post_likes_user_id_fkey
    foreign key (user_id) references public.profiles (id) on delete cascade
);

create index post_likes_user_id_idx on public.post_likes (user_id, post_id);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null,
  author_id uuid not null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint post_comments_post_id_fkey
    foreign key (post_id) references public.posts (id) on delete cascade,
  constraint post_comments_author_id_fkey
    foreign key (author_id) references public.profiles (id) on delete cascade,
  constraint post_comments_content_length_check
    check (char_length(btrim(content)) between 1 and 2000)
);

create index post_comments_post_created_at_idx
  on public.post_comments (post_id, created_at desc);
create index post_comments_author_id_idx
  on public.post_comments (author_id);

-- `channel_id` is text for compatibility with both real channel UUIDs and the
-- client's canonical `<smaller-user-uuid>_<larger-user-uuid>` DM IDs.
-- `channel_ref` is filled by a trigger for group chat so channel/group deletion
-- still cascades; it remains null for a DM.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id text not null,
  channel_ref uuid,
  sender_id uuid not null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint messages_channel_ref_fkey
    foreign key (channel_ref) references public.channels (id) on delete cascade,
  constraint messages_sender_id_fkey
    foreign key (sender_id) references public.profiles (id) on delete cascade,
  constraint messages_channel_consistency_check
    check (channel_ref is null or channel_id = channel_ref::text),
  constraint messages_channel_id_length_check
    check (char_length(channel_id) between 1 and 160),
  constraint messages_content_not_empty_check check (char_length(content) > 0)
);

create index messages_channel_created_at_idx
  on public.messages (channel_id, created_at);
create index messages_sender_created_at_idx
  on public.messages (sender_id, created_at desc);
create index messages_channel_ref_idx
  on public.messages (channel_ref) where channel_ref is not null;

-- Notification targets are explicit. `post_id` is intentionally nullable and
-- never reuses `group_id`; comment notifications target posts through its FK.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  actor_id uuid not null,
  group_id uuid,
  post_id uuid,
  type text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint notifications_user_id_fkey
    foreign key (user_id) references public.profiles (id) on delete cascade,
  constraint notifications_actor_id_fkey
    foreign key (actor_id) references public.profiles (id) on delete cascade,
  constraint notifications_group_id_fkey
    foreign key (group_id) references public.groups (id) on delete set null,
  constraint notifications_post_id_fkey
    foreign key (post_id) references public.posts (id) on delete cascade,
  constraint notifications_type_check check (
    type in (
      'apply_join', 'approved', 'rejected', 'kicked', 'disbanded',
      'friend_request', 'friend_accepted', 'comment'
    )
  ),
  constraint notifications_status_check
    check (status in ('pending', 'read', 'actioned')),
  constraint notifications_not_self_check check (user_id <> actor_id),
  constraint notifications_target_shape_check check (
    (type = 'comment' and post_id is not null and group_id is null)
    or (type <> 'comment' and post_id is null)
  )
);

create index notifications_user_status_created_at_idx
  on public.notifications (user_id, status, created_at desc);
create index notifications_actor_type_status_idx
  on public.notifications (actor_id, type, status);
create index notifications_group_id_idx
  on public.notifications (group_id) where group_id is not null;
create index notifications_post_id_idx
  on public.notifications (post_id) where post_id is not null;
create unique index notifications_one_pending_friend_request_idx
  on public.notifications (actor_id, user_id)
  where type = 'friend_request' and status = 'pending';
create unique index notifications_one_pending_group_application_idx
  on public.notifications (actor_id, group_id)
  where type = 'apply_join' and status = 'pending';

-- ---------------------------------------------------------------------------
-- Integrity and compatibility triggers
-- ---------------------------------------------------------------------------

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function private.set_updated_at();
create trigger groups_set_updated_at
before update on public.groups
for each row execute function private.set_updated_at();
create trigger channels_set_updated_at
before update on public.channels
for each row execute function private.set_updated_at();
create trigger friendships_set_updated_at
before update on public.friendships
for each row execute function private.set_updated_at();
create trigger posts_set_updated_at
before update on public.posts
for each row execute function private.set_updated_at();
create trigger post_comments_set_updated_at
before update on public.post_comments
for each row execute function private.set_updated_at();
create trigger messages_set_updated_at
before update on public.messages
for each row execute function private.set_updated_at();
create trigger notifications_set_updated_at
before update on public.notifications
for each row execute function private.set_updated_at();

-- Provision a profile from auth metadata. A database unique index, rather than
-- the client's preflight query, closes the duplicate-name race.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  display_name text;
  handle_base text;
begin
  display_name := nullif(btrim(new.raw_user_meta_data ->> 'name'), '');
  if display_name is null then
    display_name := coalesce(nullif(split_part(new.email, '@', 1), ''), 'user')
      || '-' || substr(new.id::text, 1, 6);
  end if;
  display_name := left(display_name, 80);

  handle_base := regexp_replace(lower(display_name), '[^a-z0-9]+', '', 'g');
  if handle_base = '' then
    handle_base := 'user';
  end if;

  insert into public.profiles (id, name, handle, avatar_url)
  values (
    new.id,
    display_name,
    '@' || left(handle_base, 48) || '_' || substr(new.id::text, 1, 8),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  );

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

-- Signup needs one narrow anonymous lookup without exposing the profiles table.
-- The unique index remains the final authority if two requests race.
create or replace function public.is_profile_name_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select char_length(btrim(candidate)) between 1 and 80
    and not exists (
      select 1
      from public.profiles as p
      where lower(p.name) = lower(btrim(candidate))
    );
$$;

revoke all on function public.is_profile_name_available(text) from public;
grant execute on function public.is_profile_name_available(text) to anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Keep the subset read by App's session metadata synchronized with profiles.
create or replace function private.sync_profile_auth_metadata()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  update auth.users
  set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
    || jsonb_build_object(
      'name', new.name,
      'avatar_url', new.avatar_url,
      'bio', new.bio,
      'school', new.school,
      'location', new.location
    )
  where id = new.id;
  return new;
end;
$$;

create trigger profiles_sync_auth_metadata
after update of name, avatar_url, bio, school, location on public.profiles
for each row execute function private.sync_profile_auth_metadata();

-- Resolve real group channels while leaving synthetic DM channel IDs unbound.
create or replace function private.classify_message_channel()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  select c.id
  into new.channel_ref
  from public.channels as c
  where c.id::text = new.channel_id;
  return new;
end;
$$;

create trigger messages_classify_channel
before insert or update of channel_id on public.messages
for each row execute function private.classify_message_channel();

-- Transitional compatibility: older clients sent a post UUID in `group_id`
-- for comment notifications. Move it into the canonical `post_id` before FK and
-- RLS checks. New clients should insert `post_id` directly.
create or replace function private.normalize_notification_target()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if new.type = 'comment' and new.post_id is null and new.group_id is not null then
    if exists (select 1 from public.posts as p where p.id = new.group_id) then
      new.post_id := new.group_id;
      new.group_id := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger notifications_normalize_target
before insert or update of type, group_id, post_id on public.notifications
for each row execute function private.normalize_notification_target();

create or replace function private.bump_post_like_count()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    update public.posts
    set likes_count = likes_count + 1
    where id = new.post_id;
    return new;
  end if;

  update public.posts
  set likes_count = greatest(0, likes_count - 1)
  where id = old.post_id;
  return old;
end;
$$;

create trigger post_likes_maintain_count
after insert or delete on public.post_likes
for each row execute function private.bump_post_like_count();

create or replace function private.bump_post_comment_count()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if tg_op = 'INSERT' then
    update public.posts
    set comments_count = comments_count + 1
    where id = new.post_id;
    return new;
  end if;

  update public.posts
  set comments_count = greatest(0, comments_count - 1)
  where id = old.post_id;
  return old;
end;
$$;

create trigger post_comments_maintain_count
after insert or delete on public.post_comments
for each row execute function private.bump_post_comment_count();

-- ---------------------------------------------------------------------------
-- RLS helper functions
-- ---------------------------------------------------------------------------

create or replace function private.current_user_is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select exists (
    select 1
    from public.group_members as gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
  );
$$;

create or replace function private.current_user_is_group_creator(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select exists (
    select 1
    from public.groups as g
    where g.id = p_group_id
      and g.created_by = auth.uid()
  );
$$;

create or replace function private.current_user_can_view_user(p_target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select auth.uid() is not null and (
    p_target_user_id = auth.uid()
    or exists (
      select 1
      from public.friendships as f
      where f.status = 'accepted'
        and (
          (f.user_id = auth.uid() and f.friend_id = p_target_user_id)
          or (f.friend_id = auth.uid() and f.user_id = p_target_user_id)
        )
    )
    or exists (
      select 1
      from public.group_members as mine
      join public.group_members as theirs
        on theirs.group_id = mine.group_id
      where mine.user_id = auth.uid()
        and theirs.user_id = p_target_user_id
    )
  );
$$;

create or replace function private.current_user_can_view_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select exists (
    select 1
    from public.posts as p
    where p.id = p_post_id
      and private.current_user_can_view_user(p.author_id)
  );
$$;

create or replace function private.current_user_can_access_message_channel(
  p_channel_id text
)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog
as $$
declare
  viewer_id uuid := auth.uid();
  parts text[];
  first_user uuid;
  second_user uuid;
begin
  if viewer_id is null then
    return false;
  end if;

  if exists (
    select 1
    from public.channels as c
    join public.groups as g on g.id = c.group_id
    where c.id::text = p_channel_id
      and (
        g.created_by = viewer_id
        or exists (
          select 1
          from public.group_members as gm
          where gm.group_id = g.id and gm.user_id = viewer_id
        )
      )
  ) then
    return true;
  end if;

  parts := string_to_array(p_channel_id, '_');
  if array_length(parts, 1) <> 2
    or parts[1] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    or parts[2] !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  then
    return false;
  end if;

  -- Match the canonical ordering produced by JavaScript Array.sort().
  if p_channel_id <> least(parts[1], parts[2]) || '_' || greatest(parts[1], parts[2]) then
    return false;
  end if;

  first_user := parts[1]::uuid;
  second_user := parts[2]::uuid;

  return viewer_id in (first_user, second_user)
    and exists (
      select 1
      from public.friendships as f
      where f.status = 'accepted'
        and (
          (f.user_id = first_user and f.friend_id = second_user)
          or (f.user_id = second_user and f.friend_id = first_user)
        )
    );
end;
$$;

create or replace function private.current_user_can_send_notification(
  p_recipient_id uuid,
  p_actor_id uuid,
  p_type text,
  p_group_id uuid,
  p_post_id uuid
)
returns boolean
language plpgsql
stable
security definer
set search_path = pg_catalog
as $$
declare
  viewer_id uuid := auth.uid();
begin
  if viewer_id is null
    or p_actor_id is distinct from viewer_id
    or p_recipient_id = viewer_id
  then
    return false;
  end if;

  case p_type
    when 'friend_request' then
      return p_group_id is null and p_post_id is null and exists (
        select 1 from public.friendships as f
        where f.user_id = viewer_id
          and f.friend_id = p_recipient_id
          and f.status = 'pending'
      );
    when 'friend_accepted' then
      return p_group_id is null and p_post_id is null and exists (
        select 1 from public.friendships as f
        where f.user_id = p_recipient_id
          and f.friend_id = viewer_id
          and f.status = 'accepted'
      );
    when 'apply_join' then
      return p_group_id is not null and p_post_id is null and exists (
        select 1 from public.groups as g
        where g.id = p_group_id
          and g.created_by = p_recipient_id
          and g.created_by <> viewer_id
      ) and not exists (
        select 1 from public.group_members as gm
        where gm.group_id = p_group_id and gm.user_id = viewer_id
      );
    when 'approved' then
      return p_group_id is not null and p_post_id is null
        and private.current_user_is_group_creator(p_group_id)
        and exists (
          select 1 from public.group_members as gm
          where gm.group_id = p_group_id and gm.user_id = p_recipient_id
        );
    when 'rejected' then
      return p_group_id is not null and p_post_id is null
        and private.current_user_is_group_creator(p_group_id)
        and exists (
          select 1 from public.notifications as n
          where n.user_id = viewer_id
            and n.actor_id = p_recipient_id
            and n.group_id = p_group_id
            and n.type = 'apply_join'
        );
    when 'kicked' then
      -- The current client removes membership before it creates this event.
      return p_group_id is not null and p_post_id is null
        and private.current_user_is_group_creator(p_group_id);
    when 'disbanded' then
      return p_group_id is not null and p_post_id is null
        and private.current_user_is_group_creator(p_group_id)
        and exists (
          select 1 from public.group_members as gm
          where gm.group_id = p_group_id and gm.user_id = p_recipient_id
        );
    when 'comment' then
      return p_group_id is null and p_post_id is not null and exists (
        select 1
        from public.posts as p
        where p.id = p_post_id and p.author_id = p_recipient_id
      ) and exists (
        select 1
        from public.post_comments as c
        where c.post_id = p_post_id and c.author_id = viewer_id
      );
    else
      return false;
  end case;
end;
$$;

revoke all on all functions in schema private from public;
grant usage on schema private to authenticated;
grant execute on function private.current_user_is_group_member(uuid) to authenticated;
grant execute on function private.current_user_is_group_creator(uuid) to authenticated;
grant execute on function private.current_user_can_view_user(uuid) to authenticated;
grant execute on function private.current_user_can_view_post(uuid) to authenticated;
grant execute on function private.current_user_can_access_message_channel(text) to authenticated;
grant execute on function private.current_user_can_send_notification(uuid, uuid, text, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.channels enable row level security;
alter table public.group_members enable row level security;
alter table public.friendships enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

create policy profiles_select_authenticated
on public.profiles for select to authenticated
using (true);

create policy profiles_update_self
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy groups_select_authenticated
on public.groups for select to authenticated
using (true);

create policy groups_insert_creator
on public.groups for insert to authenticated
with check (created_by = auth.uid());

create policy groups_update_creator
on public.groups for update to authenticated
using (created_by = auth.uid())
with check (created_by = auth.uid());

create policy groups_delete_creator
on public.groups for delete to authenticated
using (created_by = auth.uid());

create policy channels_select_visible_group
on public.channels for select to authenticated
using (
  exists (
    select 1 from public.groups as g
    where g.id = group_id
      and (
        not g.is_private
        or g.created_by = auth.uid()
        or private.current_user_is_group_member(g.id)
      )
  )
);

create policy channels_insert_group_creator
on public.channels for insert to authenticated
with check (private.current_user_is_group_creator(group_id));

create policy channels_update_group_creator
on public.channels for update to authenticated
using (private.current_user_is_group_creator(group_id))
with check (private.current_user_is_group_creator(group_id));

create policy channels_delete_group_creator
on public.channels for delete to authenticated
using (private.current_user_is_group_creator(group_id));

create policy group_members_select_visible_group
on public.group_members for select to authenticated
using (
  private.current_user_is_group_member(group_id)
  or private.current_user_is_group_creator(group_id)
  or exists (
    select 1 from public.groups as g
    where g.id = group_id and not g.is_private
  )
);

create policy group_members_insert_allowed
on public.group_members for insert to authenticated
with check (
  (
    user_id = auth.uid()
    and role = 'owner'
    and private.current_user_is_group_creator(group_id)
  )
  or (
    user_id = auth.uid()
    and role = 'member'
    and exists (
      select 1 from public.groups as g
      where g.id = group_id and not g.is_private
    )
  )
  or (
    role = 'member'
    and private.current_user_is_group_creator(group_id)
    and exists (
      select 1 from public.notifications as n
      where n.user_id = auth.uid()
        and n.actor_id = group_members.user_id
        and n.group_id = group_members.group_id
        and n.type = 'apply_join'
        and n.status = 'pending'
    )
  )
);

create policy group_members_update_creator
on public.group_members for update to authenticated
using (private.current_user_is_group_creator(group_id))
with check (private.current_user_is_group_creator(group_id));

create policy group_members_delete_self_or_creator
on public.group_members for delete to authenticated
using (
  user_id = auth.uid()
  or private.current_user_is_group_creator(group_id)
);

create policy friendships_select_participant
on public.friendships for select to authenticated
using (auth.uid() in (user_id, friend_id));

create policy friendships_insert_sender
on public.friendships for insert to authenticated
with check (user_id = auth.uid() and status = 'pending');

create policy friendships_update_recipient
on public.friendships for update to authenticated
using (friend_id = auth.uid() and status = 'pending')
with check (friend_id = auth.uid() and status in ('accepted', 'rejected'));

create policy friendships_delete_participant
on public.friendships for delete to authenticated
using (auth.uid() in (user_id, friend_id));

create policy posts_select_network
on public.posts for select to authenticated
using (private.current_user_can_view_user(author_id));

create policy posts_insert_author
on public.posts for insert to authenticated
with check (author_id = auth.uid());

create policy posts_update_author
on public.posts for update to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

create policy posts_delete_author
on public.posts for delete to authenticated
using (author_id = auth.uid());

create policy post_likes_select_self
on public.post_likes for select to authenticated
using (user_id = auth.uid());

create policy post_likes_insert_self
on public.post_likes for insert to authenticated
with check (
  user_id = auth.uid()
  and private.current_user_can_view_post(post_id)
);

create policy post_likes_delete_self
on public.post_likes for delete to authenticated
using (user_id = auth.uid());

create policy post_comments_select_visible_post
on public.post_comments for select to authenticated
using (private.current_user_can_view_post(post_id));

create policy post_comments_insert_author
on public.post_comments for insert to authenticated
with check (
  author_id = auth.uid()
  and private.current_user_can_view_post(post_id)
);

create policy post_comments_update_author
on public.post_comments for update to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

create policy post_comments_delete_author_or_post_owner
on public.post_comments for delete to authenticated
using (
  author_id = auth.uid()
  or exists (
    select 1 from public.posts as p
    where p.id = post_id and p.author_id = auth.uid()
  )
);

create policy messages_select_channel_participant
on public.messages for select to authenticated
using (private.current_user_can_access_message_channel(channel_id));

create policy messages_insert_channel_participant
on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and private.current_user_can_access_message_channel(channel_id)
);

create policy messages_update_sender
on public.messages for update to authenticated
using (sender_id = auth.uid())
with check (
  sender_id = auth.uid()
  and private.current_user_can_access_message_channel(channel_id)
);

create policy messages_delete_sender
on public.messages for delete to authenticated
using (sender_id = auth.uid());

create policy notifications_select_recipient_or_applicant
on public.notifications for select to authenticated
using (
  user_id = auth.uid()
  or (actor_id = auth.uid() and type = 'apply_join')
);

create policy notifications_insert_valid_event
on public.notifications for insert to authenticated
with check (
  private.current_user_can_send_notification(
    user_id, actor_id, type, group_id, post_id
  )
);

create policy notifications_update_recipient
on public.notifications for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy notifications_delete_recipient
on public.notifications for delete to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Column-level grants: RLS limits rows; these grants also protect ownership,
-- counters, timestamps, and foreign keys from client-side mutation.
-- ---------------------------------------------------------------------------

revoke all on table
  public.profiles,
  public.groups,
  public.channels,
  public.group_members,
  public.friendships,
  public.posts,
  public.post_likes,
  public.post_comments,
  public.messages,
  public.notifications
from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (name, handle, avatar_url, cover_url, bio, school, company, location)
  on public.profiles to authenticated;

grant select, delete on public.groups to authenticated;
grant insert (name, icon, description, created_by, is_private)
  on public.groups to authenticated;
grant update (name, icon, description, is_private)
  on public.groups to authenticated;

grant select, delete on public.channels to authenticated;
grant insert (group_id, name, type) on public.channels to authenticated;
grant update (name, type) on public.channels to authenticated;

grant select, delete on public.group_members to authenticated;
grant insert (group_id, user_id, role) on public.group_members to authenticated;
grant update (role) on public.group_members to authenticated;

grant select, delete on public.friendships to authenticated;
grant insert (user_id, friend_id, status) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;

grant select, delete on public.posts to authenticated;
grant insert (author_id, content, image_url, video_url) on public.posts to authenticated;
grant update (content, image_url, video_url) on public.posts to authenticated;

grant select, delete on public.post_likes to authenticated;
grant insert (post_id, user_id) on public.post_likes to authenticated;

grant select, delete on public.post_comments to authenticated;
grant insert (post_id, author_id, content) on public.post_comments to authenticated;
grant update (content) on public.post_comments to authenticated;

grant select, delete on public.messages to authenticated;
grant insert (channel_id, sender_id, content) on public.messages to authenticated;
grant update (content) on public.messages to authenticated;

grant select, delete on public.notifications to authenticated;
grant insert (user_id, actor_id, group_id, post_id, type)
  on public.notifications to authenticated;
grant update (status) on public.notifications to authenticated;

grant all on table
  public.profiles,
  public.groups,
  public.channels,
  public.group_members,
  public.friendships,
  public.posts,
  public.post_likes,
  public.post_comments,
  public.messages,
  public.notifications
to service_role;

-- ---------------------------------------------------------------------------
-- Storage: one public bucket matching lib/media.ts.
-- Public media is a deliberate product choice. Upload/update/delete remains
-- limited to an authenticated user's own first path segment and known scope.
-- SVG is excluded to avoid script-capable uploads in a public bucket.
-- ---------------------------------------------------------------------------

insert into storage.buckets (
  id,
  name,
  "public",
  file_size_limit,
  allowed_mime_types
)
values (
  'media',
  'media',
  true,
  52428800,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
    'image/heic', 'image/heif',
    'video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'
  ]::text[]
)
on conflict (id) do update
set name = excluded.name,
    "public" = excluded."public",
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists media_public_read on storage.objects;
create policy media_public_read
on storage.objects for select to public
using (bucket_id = 'media');

drop policy if exists media_insert_own_scoped_path on storage.objects;
create policy media_insert_own_scoped_path
on storage.objects for insert to authenticated
with check (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('avatars', 'posts', 'messages')
);

drop policy if exists media_update_own_scoped_path on storage.objects;
create policy media_update_own_scoped_path
on storage.objects for update to authenticated
using (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('avatars', 'posts', 'messages')
)
with check (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('avatars', 'posts', 'messages')
);

drop policy if exists media_delete_own_scoped_path on storage.objects;
create policy media_delete_own_scoped_path
on storage.objects for delete to authenticated
using (
  bucket_id = 'media'
  and (storage.foldername(name))[1] = auth.uid()::text
  and (storage.foldername(name))[2] in ('avatars', 'posts', 'messages')
);

-- Realtime INSERT events are used by group chat and direct messages. RLS SELECT
-- policies are still applied to subscribers.
do $$
begin
  if exists (
    select 1 from pg_publication where pubname = 'supabase_realtime'
  ) then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;
  else
    create publication supabase_realtime for table public.messages;
  end if;
end;
$$;

commit;
