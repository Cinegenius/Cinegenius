-- The public reference and private object have different random identifiers.
-- Reuse the two existing private buckets and their owner/UUID layout so the
-- account erasure inventory includes abandoned uploads, even after a crash.
create table public.focus_media (
  owner_id text not null references public.profiles(user_id) on delete cascade
    check (owner_id ~ '^[A-Za-z0-9_-]{1,128}$'),
  reference_url text primary key,
  storage_path text unique not null,
  mime_type text not null check (mime_type in ('image/webp','video/mp4')),
  byte_size integer not null check (byte_size between 1 and
    case when mime_type='image/webp' then 4194304 else 3145728 end),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  check (storage_path ~ ('^'||owner_id||'/[a-f0-9]{32}[.]'||case when mime_type='image/webp' then 'webp' else 'mp4' end||'$')),
  check (reference_url ~ ('^/api/media/focus/'||owner_id||'/[a-f0-9]{32}[.]'||case when mime_type='image/webp' then 'webp' else 'mp4' end||'$')),
  check (reference_url <> '/api/media/focus/'||storage_path)
);
create index focus_media_owner on public.focus_media (owner_id,created_at);
alter table public.focus_media enable row level security;
revoke all on public.focus_media from public,anon,authenticated,service_role;
grant select,insert on public.focus_media to service_role;
