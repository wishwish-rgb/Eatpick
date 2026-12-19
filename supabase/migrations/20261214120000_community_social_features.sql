create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter table public.community_posts
  add column if not exists food_category text,
  add column if not exists price integer,
  add column if not exists rating numeric(2, 1),
  add column if not exists spice_level smallint,
  add column if not exists want_again boolean,
  add column if not exists hashtags text[] not null default '{}',
  add column if not exists like_count integer not null default 0,
  add column if not exists comment_count integer not null default 0;

alter table public.community_posts
  add constraint community_posts_food_category_check
    check (food_category is null or food_category in (
      '한식', '중식', '일식', '양식', '분식', '디저트', '카페', '편의점', '배달 음식', '간편식',
      '패스트푸드', '동남아', '인도·커리', '멕시칸', '해산물', '샐러드·건강식', '브런치', '기타'
    )),
  add constraint community_posts_price_check
    check (price is null or price between 0 and 1000000),
  add constraint community_posts_rating_check
    check (rating is null or (rating between 1 and 5 and rating * 2 = trunc(rating * 2))),
  add constraint community_posts_spice_check
    check (spice_level is null or spice_level between 1 and 5),
  add constraint community_posts_tags_check
    check (cardinality(hashtags) <= 8),
  add constraint community_posts_counts_check
    check (like_count >= 0 and comment_count >= 0);

create index if not exists community_posts_popular_idx
  on public.community_posts (like_count desc, created_at desc)
  where visibility = 'community';
create index if not exists community_posts_category_idx
  on public.community_posts (food_category, created_at desc)
  where visibility = 'community';

create table public.community_post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  storage_path text not null unique,
  position smallint not null check (position between 0 and 9),
  created_at timestamptz not null default now(),
  unique (post_id, position),
  check (storage_path ~ ('^' || user_id::text || '/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'))
);
create index community_post_images_post_idx on public.community_post_images (post_id, position);
alter table public.community_post_images enable row level security;
revoke all on public.community_post_images from public, anon, authenticated;
grant select, insert, delete on public.community_post_images to authenticated;

create table public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  parent_id uuid,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now(),
  unique (id, post_id),
  foreign key (parent_id, post_id)
    references public.community_comments (id, post_id) on delete cascade
);
create index community_comments_post_idx on public.community_comments (post_id, created_at, id);
create index community_comments_author_idx on public.community_comments (user_id, created_at desc);
alter table public.community_comments enable row level security;
revoke all on public.community_comments from public, anon, authenticated;
grant select, insert, delete on public.community_comments to authenticated;
grant update (body) on public.community_comments to authenticated;

create table public.community_comment_likes (
  comment_id uuid not null references public.community_comments (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
alter table public.community_comment_likes enable row level security;
revoke all on public.community_comment_likes from public, anon, authenticated;
grant select, insert, delete on public.community_comment_likes to authenticated;

create table public.community_saves (
  post_id uuid not null references public.community_posts (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index community_saves_user_idx on public.community_saves (user_id, saved_at desc);
alter table public.community_saves enable row level security;
revoke all on public.community_saves from public, anon, authenticated;
grant select, insert, delete on public.community_saves to authenticated;

create table public.community_follows (
  follower_id uuid not null references auth.users (id) on delete cascade,
  following_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index community_follows_following_idx on public.community_follows (following_id, created_at desc);
alter table public.community_follows enable row level security;
revoke all on public.community_follows from public, anon, authenticated;
grant select, insert, delete on public.community_follows to authenticated;

create table public.community_notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid not null references auth.users (id) on delete cascade,
  notification_type text not null check (notification_type in ('like', 'comment', 'reply', 'follow')),
  post_id uuid references public.community_posts (id) on delete cascade,
  comment_id uuid references public.community_comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index community_notifications_inbox_idx
  on public.community_notifications (recipient_id, created_at desc);
create index community_notifications_unread_idx
  on public.community_notifications (recipient_id) where read_at is null;
alter table public.community_notifications enable row level security;
revoke all on public.community_notifications from public, anon, authenticated;
grant select on public.community_notifications to authenticated;
grant update (read_at) on public.community_notifications to authenticated;

create table public.community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reported_user_id uuid references auth.users (id) on delete set null,
  post_id uuid references public.community_posts (id) on delete set null,
  comment_id uuid references public.community_comments (id) on delete set null,
  reason text not null check (reason in ('spam', 'harassment', 'personal_info', 'harmful', 'other')),
  details text not null default '' check (char_length(details) <= 300),
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  check (num_nonnulls(reported_user_id, post_id, comment_id) = 1)
);
create index community_reports_queue_idx on public.community_reports (status, created_at);
alter table public.community_reports enable row level security;
revoke all on public.community_reports from public, anon, authenticated;
grant insert on public.community_reports to authenticated;

create table public.community_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index community_blocks_blocked_idx on public.community_blocks (blocked_id, blocker_id);
alter table public.community_blocks enable row level security;
revoke all on public.community_blocks from public, anon, authenticated;
grant select, insert, delete on public.community_blocks to authenticated;

create or replace function private.can_view_community_member(member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) = member_id
    or (
      (select auth.uid()) is not null
      and not exists (
        select 1 from public.community_blocks b
        where (b.blocker_id = (select auth.uid()) and b.blocked_id = member_id)
           or (b.blocker_id = member_id and b.blocked_id = (select auth.uid()))
      )
    );
$$;
revoke all on function private.can_view_community_member(uuid) from public, anon;
grant execute on function private.can_view_community_member(uuid) to authenticated;

drop policy "Signed-in members can read community profile cards" on public.community_profiles;
create policy "Members see profile cards unless either side blocked"
  on public.community_profiles for select to authenticated
  using ((select private.can_view_community_member(user_id)));

drop policy "Members can read shared posts and their private posts" on public.community_posts;
create policy "Members read visible shared posts and their own private posts"
  on public.community_posts for select to authenticated
  using (
    (select auth.uid()) = user_id
    or (visibility = 'community' and (select private.can_view_community_member(user_id)))
  );

create policy "Members read visible post photos"
  on public.community_post_images for select to authenticated
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id
        and (p.user_id = (select auth.uid()) or (
          p.visibility = 'community'
          and (select private.can_view_community_member(p.user_id))
        ))
    )
  );
create policy "Members add photos to their own posts"
  on public.community_post_images for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.community_posts p
      where p.id = post_id and p.user_id = (select auth.uid())
    )
  );
create policy "Members remove photos from their own posts"
  on public.community_post_images for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Members read comments on visible posts"
  on public.community_comments for select to authenticated
  using (
    exists (
      select 1 from public.community_posts p
      where p.id = post_id and p.visibility = 'community'
        and (select private.can_view_community_member(p.user_id))
    )
  );
create policy "Members comment on visible posts as themselves"
  on public.community_comments for insert to authenticated
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.community_posts p
      where p.id = post_id and p.visibility = 'community'
        and (select private.can_view_community_member(p.user_id))
    )
  );
create policy "Members edit their own comments"
  on public.community_comments for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Members delete their own comments"
  on public.community_comments for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Members read reactions on visible comments"
  on public.community_comment_likes for select to authenticated
  using (exists (
    select 1 from public.community_comments c
    join public.community_posts p on p.id = c.post_id
    where c.id = comment_id and p.visibility = 'community'
      and (select private.can_view_community_member(p.user_id))
  ));
create policy "Members like visible comments"
  on public.community_comment_likes for insert to authenticated
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.community_comments c
      join public.community_posts p on p.id = c.post_id
      where c.id = comment_id and p.visibility = 'community'
        and (select private.can_view_community_member(p.user_id))
    )
  );
create policy "Members undo their own comment likes"
  on public.community_comment_likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Members read only their saved posts"
  on public.community_saves for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Members save visible posts privately"
  on public.community_saves for insert to authenticated
  with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.community_posts p
      where p.id = post_id and p.visibility = 'community'
        and (select private.can_view_community_member(p.user_id))
    )
  );
create policy "Members remove their own saved posts"
  on public.community_saves for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Members see follow links connected to themselves"
  on public.community_follows for select to authenticated
  using (follower_id = (select auth.uid()) or following_id = (select auth.uid()));
create policy "Members follow visible profiles"
  on public.community_follows for insert to authenticated
  with check (
    follower_id = (select auth.uid())
    and (select private.can_view_community_member(following_id))
    and exists (select 1 from public.community_profiles p where p.user_id = following_id)
  );
create policy "Members unfollow their own follows"
  on public.community_follows for delete to authenticated
  using (follower_id = (select auth.uid()));

create policy "Members read their own notifications"
  on public.community_notifications for select to authenticated
  using (recipient_id = (select auth.uid()));
create policy "Members mark their own notifications read"
  on public.community_notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

create policy "Members submit their own reports"
  on public.community_reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid())
    and (reported_user_id is null or reported_user_id <> (select auth.uid()))
  );

create policy "Members manage their own block list"
  on public.community_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "Members block other accounts"
  on public.community_blocks for insert to authenticated
  with check (
    blocker_id = (select auth.uid())
    and blocked_id <> (select auth.uid())
    and exists (select 1 from public.community_profiles p where p.user_id = blocked_id)
  );
create policy "Members unblock their own block list"
  on public.community_blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

create or replace function private.sync_community_post_counts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_post uuid;
  delta integer;
begin
  if tg_table_name = 'community_likes' then
    target_post := case when tg_op = 'DELETE' then old.post_id else new.post_id end;
    delta := case when tg_op = 'INSERT' then 1 else -1 end;
    update public.community_posts
      set like_count = greatest(0, like_count + delta)
      where id = target_post;
  else
    target_post := case when tg_op = 'DELETE' then old.post_id else new.post_id end;
    delta := case when tg_op = 'INSERT' then 1 else -1 end;
    update public.community_posts
      set comment_count = greatest(0, comment_count + delta)
      where id = target_post;
  end if;
  return null;
end;
$$;
revoke all on function private.sync_community_post_counts() from public, anon, authenticated;
create trigger community_like_counts
  after insert or delete on public.community_likes
  for each row execute function private.sync_community_post_counts();
create trigger community_comment_counts
  after insert or delete on public.community_comments
  for each row execute function private.sync_community_post_counts();

update public.community_posts p
  set like_count = (select count(*)::integer from public.community_likes l where l.post_id = p.id)
  where p.like_count = 0;

create or replace function private.create_community_activity_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient uuid;
  actor uuid;
  target_post uuid;
  target_comment uuid;
  kind text;
begin
  if tg_table_name = 'community_likes' then
    actor := new.user_id;
    target_post := new.post_id;
    select p.user_id into recipient from public.community_posts p where p.id = target_post;
    kind := 'like';
  elsif tg_table_name = 'community_comments' then
    actor := new.user_id;
    target_post := new.post_id;
    target_comment := new.id;
    if new.parent_id is not null then
      select c.user_id into recipient from public.community_comments c where c.id = new.parent_id;
      kind := 'reply';
    else
      select p.user_id into recipient from public.community_posts p where p.id = target_post;
      kind := 'comment';
    end if;
  else
    actor := new.follower_id;
    recipient := new.following_id;
    kind := 'follow';
  end if;
  if recipient is not null and actor is not null and recipient <> actor then
    insert into public.community_notifications (recipient_id, actor_id, notification_type, post_id, comment_id)
    values (recipient, actor, kind, target_post, target_comment);
  end if;
  return null;
end;
$$;
revoke all on function private.create_community_activity_notification() from public, anon, authenticated;
create trigger community_like_notifications
  after insert on public.community_likes
  for each row execute function private.create_community_activity_notification();
create trigger community_comment_notifications
  after insert on public.community_comments
  for each row execute function private.create_community_activity_notification();
create trigger community_follow_notifications
  after insert on public.community_follows
  for each row execute function private.create_community_activity_notification();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-post-media', 'community-post-media', false, 3145728, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg'];

create policy "Members upload optimized photos to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'community-post-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$')
  );
create policy "Members read photos attached to visible posts"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'community-post-media'
    and exists (
      select 1
      from public.community_post_images i
      join public.community_posts p on p.id = i.post_id
      where i.storage_path = storage.objects.name
        and (p.user_id = (select auth.uid()) or (
          p.visibility = 'community'
          and (select private.can_view_community_member(p.user_id))
        ))
    )
  );
create policy "Members delete their own uploaded photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'community-post-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
