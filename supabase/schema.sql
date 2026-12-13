-- Run this once in Supabase Dashboard -> SQL Editor

create table if not exists public.user_signatures (
  id text primary key,
  user_email text not null,
  template text not null default 'showcase',
  full_name text not null default '',
  job_title text not null default '',
  company text not null default '',
  department text not null default '',
  email text not null default '',
  phone text not null default '',
  website text not null default '',
  location text not null default '',
  show_verified_badge boolean not null default true,
  show_avatar boolean not null default true,
  avatar_url text not null default '',
  avatar_shape text not null default 'square',
  show_logo boolean not null default true,
  logo_text text not null default '',
  logo_url text not null default '',
  social_links jsonb not null default '[]'::jsonb,
  social_icon_style text not null default 'brand',
  social_icon_color text not null default '#4F46E5',
  custom_links jsonb not null default '[]'::jsonb,
  custom_link_icon_style text not null default 'brand',
  custom_link_icon_color text not null default '#4F46E5',
  accent_color text not null default '#4F46E5',
  config_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_signatures_user_email
  on public.user_signatures (user_email);

alter table public.user_signatures enable row level security;

drop policy if exists "Allow public read user_signatures" on public.user_signatures;
create policy "Allow public read user_signatures"
  on public.user_signatures for select
  using (true);

drop policy if exists "Allow public insert user_signatures" on public.user_signatures;
create policy "Allow public insert user_signatures"
  on public.user_signatures for insert
  with check (true);

drop policy if exists "Allow public update user_signatures" on public.user_signatures;
create policy "Allow public update user_signatures"
  on public.user_signatures for update
  using (true)
  with check (true);

-- Ensure public Storage bucket for avatars, logos, custom icons & animated GIFs
insert into storage.buckets (id, name, public)
values ('signatures', 'signatures', true)
on conflict (id) do nothing;

drop policy if exists "Public read signatures" on storage.objects;
create policy "Public read signatures"
  on storage.objects for select
  using (bucket_id = 'signatures');

drop policy if exists "Allow upload signatures" on storage.objects;
create policy "Allow upload signatures"
  on storage.objects for insert
  with check (bucket_id = 'signatures');

drop policy if exists "Allow update signatures" on storage.objects;
create policy "Allow update signatures"
  on storage.objects for update
  using (bucket_id = 'signatures');
