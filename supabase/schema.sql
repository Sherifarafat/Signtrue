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

drop policy if exists "Allow public delete user_signatures" on public.user_signatures;
create policy "Allow public delete user_signatures"
  on public.user_signatures for delete
  using (true);

-- Company team users, template assignment policy, and email invite tracking
create table if not exists public.company_users (
  id uuid primary key default gen_random_uuid(),
  company_owner_email text not null,
  company_name text not null default '',
  full_name text not null,
  email text not null,
  username text not null,
  allow_template_selection boolean not null default true,
  assigned_template text not null default 'showcase',
  invite_token text not null unique,
  invite_status text not null default 'pending',
  invited_at timestamptz,
  joined_at timestamptz,
  auth_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint company_users_owner_email_unique unique (company_owner_email, email)
);

create index if not exists idx_company_users_owner_email
  on public.company_users (company_owner_email);

create index if not exists idx_company_users_email
  on public.company_users (email);

create index if not exists idx_company_users_invite_token
  on public.company_users (invite_token);

alter table public.company_users enable row level security;

drop policy if exists "Allow public read company_users" on public.company_users;
create policy "Allow public read company_users"
  on public.company_users for select
  using (true);

drop policy if exists "Allow public insert company_users" on public.company_users;
create policy "Allow public insert company_users"
  on public.company_users for insert
  with check (true);

drop policy if exists "Allow public update company_users" on public.company_users;
create policy "Allow public update company_users"
  on public.company_users for update
  using (true)
  with check (true);

drop policy if exists "Allow public delete company_users" on public.company_users;
create policy "Allow public delete company_users"
  on public.company_users for delete
  using (true);

-- Account profiles storing Solo vs Company account type, plan tier, and user seat limit
create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  email text not null unique,
  full_name text not null default '',
  username text not null default '',
  account_type text not null default 'solo' check (account_type in ('solo', 'company')),
  company_name text not null default '',
  plan_name text not null default 'Solo Creator',
  user_seat_limit integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_profiles_email
  on public.user_profiles (email);

create index if not exists idx_user_profiles_auth_user_id
  on public.user_profiles (auth_user_id);

alter table public.user_profiles enable row level security;

drop policy if exists "Allow public read user_profiles" on public.user_profiles;
create policy "Allow public read user_profiles"
  on public.user_profiles for select
  using (true);

drop policy if exists "Allow public insert user_profiles" on public.user_profiles;
create policy "Allow public insert user_profiles"
  on public.user_profiles for insert
  with check (true);

drop policy if exists "Allow public update user_profiles" on public.user_profiles;
create policy "Allow public update user_profiles"
  on public.user_profiles for update
  using (true)
  with check (true);

drop policy if exists "Allow public delete user_profiles" on public.user_profiles;
create policy "Allow public delete user_profiles"
  on public.user_profiles for delete
  using (true);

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
