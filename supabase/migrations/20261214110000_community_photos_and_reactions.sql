alter table public.community_profiles
  add column avatar_path text,
  add constraint community_profiles_avatar_owner check (
    avatar_path is null or avatar_path ~ (
      '^' || user_id::text || '/[0-9a-f-]{36}\.jpg$'
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-avatars', 'community-avatars', false, 524288, array['image/jpeg']);

create policy "Members can upload their own profile photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
  );

create policy "Members can read saved profile photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'community-avatars'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or exists (select 1 from public.community_profiles where avatar_path = storage.objects.name)
    )
  );

create policy "Members can delete their own profile photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'community-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and not exists (select 1 from public.community_profiles where avatar_path = storage.objects.name)
  );

create index community_profiles_avatar_path_idx
  on public.community_profiles (avatar_path) where avatar_path is not null;

create table public.community_likes (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (post_id, user_id)
);

create index community_likes_user_idx on public.community_likes (user_id);
alter table public.community_likes enable row level security;
revoke all on public.community_likes from public, anon, authenticated;
grant select, insert, delete on public.community_likes to authenticated;

create policy "Members can see reactions on shared posts"
  on public.community_likes for select to authenticated
  using (exists (
    select 1 from public.community_posts
    where id = post_id and visibility = 'community'
  ));
create policy "Members can react to shared posts as themselves"
  on public.community_likes for insert to authenticated
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.community_posts
      where id = post_id and visibility = 'community'
    )
  );
create policy "Members can undo their own reactions"
  on public.community_likes for delete to authenticated
  using (user_id = (select auth.uid()));
