-- Cover foreign-key lookups used by deletes, replies, and activity history.
create index if not exists community_comment_likes_user_idx
  on public.community_comment_likes (user_id);
create index if not exists community_comments_parent_idx
  on public.community_comments (parent_id, post_id)
  where parent_id is not null;
create index if not exists community_notifications_actor_idx
  on public.community_notifications (actor_id);
create index if not exists community_notifications_comment_idx
  on public.community_notifications (comment_id)
  where comment_id is not null;
create index if not exists community_notifications_post_idx
  on public.community_notifications (post_id)
  where post_id is not null;
create index if not exists community_post_images_user_idx
  on public.community_post_images (user_id);
create index if not exists community_reports_reporter_idx
  on public.community_reports (reporter_id);
create index if not exists community_reports_reported_user_idx
  on public.community_reports (reported_user_id)
  where reported_user_id is not null;
create index if not exists community_reports_post_idx
  on public.community_reports (post_id)
  where post_id is not null;
create index if not exists community_reports_comment_idx
  on public.community_reports (comment_id)
  where comment_id is not null;
