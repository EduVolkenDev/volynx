-- Server-owned campaign queue for official social APIs.
-- Provider tokens and recipient data never belong in this table.

create table if not exists public.social_publications (
  id uuid primary key default gen_random_uuid(),
  slot_key text not null,
  platform text not null check (platform in ('instagram', 'tiktok', 'whatsapp')),
  locale text not null check (locale in ('pt-BR', 'en-GB')),
  media_url text,
  caption text not null,
  scheduled_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'published', 'failed', 'blocked')),
  attempts integer not null default 0 check (attempts >= 0),
  provider_post_id text,
  provider_publish_id text,
  last_error text,
  published_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (slot_key, platform, locale)
);

create index if not exists social_publications_due_idx
  on public.social_publications (scheduled_at, status, created_at);

alter table public.social_publications enable row level security;
revoke all on table public.social_publications from anon, authenticated;
grant select, insert, update, delete on table public.social_publications to service_role;
