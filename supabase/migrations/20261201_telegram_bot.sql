-- Telegram bot users and notification deduplication
create table if not exists public.telegram_bot_users (
  telegram_id bigint primary key,
  username text,
  first_name text,
  last_name text,
  chat_id bigint not null,
  notifications_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.telegram_notification_events (
  id bigint generated always as identity primary key,
  telegram_id bigint not null references public.telegram_bot_users(telegram_id) on delete cascade,
  event_key text not null,
  event_type text not null,
  sent_at timestamptz not null default now(),
  unique (telegram_id, event_key)
);

create index if not exists telegram_notification_events_sent_at_idx
  on public.telegram_notification_events(sent_at desc);

alter table public.telegram_bot_users enable row level security;
alter table public.telegram_notification_events enable row level security;
-- No client policies: only the Edge Function service role may access these tables.
