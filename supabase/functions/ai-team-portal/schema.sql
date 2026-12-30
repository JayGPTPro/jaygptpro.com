-- AI Team Challenge portal. Run once, before deploying ai-team-portal and the new stripe-webhook.
-- Needs ai_team_enrollments (stripe-webhook/ai_team_enrollments.sql), which already exists.

-- Which channel a sale came from.
alter table public.ai_team_enrollments add column if not exists source text;
alter table public.ai_team_enrollments add column if not exists checkout_ref text;

-- The lessons and practice files. Only the server reads them.
create table if not exists public.ai_team_content (
  key text primary key,
  body jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.ai_team_content enable row level security;

create table if not exists public.ai_team_logins (
  email text primary key,
  code_sent_at timestamptz,
  codes_from timestamptz,          -- start of the current six hours, and how many codes went out in them
  codes integer not null default 0,
  last_seen_at timestamptz
);
alter table public.ai_team_logins enable row level security;

-- One row per mail that went out, so nobody gets the same one twice.
create table if not exists public.ai_team_email_log (
  email_id text not null,
  recipient text not null,
  sent_at timestamptz not null default now(),
  primary key (email_id, recipient)
);
alter table public.ai_team_email_log enable row level security;

create or replace view public.ai_team_sales_by_source with (security_invoker = true) as
  select coalesce(source, 'unknown') as source, group_no, currency, count(*) as sales, sum(amount_paid) / 100.0 as revenue
  from public.ai_team_enrollments where refunded_at is null group by 1, 2, 3;
revoke all on public.ai_team_content, public.ai_team_logins, public.ai_team_email_log, public.ai_team_sales_by_source from public, anon, authenticated;
-- New tables are no longer opened to the server by themselves (Supabase, 30.10.2026).
grant select, insert, update, delete on public.ai_team_enrollments, public.ai_team_content, public.ai_team_logins, public.ai_team_email_log to service_role;
grant select on public.ai_team_sales_by_source to service_role;

-- The daily mails stay off until this is set to {"armed": true}.
insert into public.settings (key, value) values ('ai_team_emails_armed', '{"armed": false}') on conflict (key) do nothing;
