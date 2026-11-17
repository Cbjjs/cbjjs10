create table if not exists public.app_secrets (
  key text primary key,
  value text not null,
  description text,
  created_at timestamp with time zone not null default now()
);