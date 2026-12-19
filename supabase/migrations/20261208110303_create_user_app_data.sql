create table public.user_app_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_app_data_payload_object check (jsonb_typeof(payload) = 'object')
);

alter table public.user_app_data enable row level security;
revoke all on public.user_app_data from public, anon;
grant select, insert, update, delete on public.user_app_data to authenticated;

create policy "Users read own app data"
  on public.user_app_data for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users create own app data"
  on public.user_app_data for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users update own app data"
  on public.user_app_data for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users delete own app data"
  on public.user_app_data for delete to authenticated
  using ((select auth.uid()) = user_id);
