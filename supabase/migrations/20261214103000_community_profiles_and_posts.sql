create table public.community_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 24),
  bio text not null default '' check (char_length(bio) <= 180),
  avatar_style text not null default 'peach'
    check (avatar_style in ('peach', 'sage', 'sky', 'lavender', 'butter')),
  updated_at timestamptz not null default now()
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  post_type text not null check (post_type in ('meal', 'diet', 'daily')),
  menu_name text check (menu_name is null or char_length(menu_name) <= 80),
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  visibility text not null default 'private'
    check (visibility in ('private', 'community')),
  created_at timestamptz not null default now()
);

create index community_posts_feed_idx
  on public.community_posts (created_at desc)
  where visibility = 'community';
create index community_posts_owner_idx
  on public.community_posts (user_id, created_at desc);

alter table public.community_profiles enable row level security;
alter table public.community_posts enable row level security;

revoke all on public.community_profiles from anon, authenticated;
revoke all on public.community_posts from anon, authenticated;
grant select, insert, update, delete on public.community_profiles to authenticated;
grant select, insert, delete on public.community_posts to authenticated;

create policy "Signed-in members can read community profile cards"
  on public.community_profiles for select to authenticated
  using (true);
create policy "Members can create their own profile"
  on public.community_profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Members can edit their own profile"
  on public.community_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Members can remove their own profile"
  on public.community_profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Members can read shared posts and their private posts"
  on public.community_posts for select to authenticated
  using (visibility = 'community' or (select auth.uid()) = user_id);
create policy "Members can publish posts as themselves"
  on public.community_posts for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Members can delete their own posts"
  on public.community_posts for delete to authenticated
  using ((select auth.uid()) = user_id);
