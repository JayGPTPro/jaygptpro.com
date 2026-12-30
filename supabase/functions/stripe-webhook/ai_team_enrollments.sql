-- AI Team Challenge students. One row per payment. Run this before deploying the webhook.
create table if not exists public.ai_team_enrollments (
  payment_id text primary key,
  email text not null default '',
  name text,
  group_no smallint check (group_no in (1, 2)),
  amount_paid integer not null default 0,
  currency text not null default 'usd',
  payment_link text,
  created_at timestamptz not null default now(),
  welcome_sent_at timestamptz,
  refunded_at timestamptz
);
create index if not exists ai_team_enrollments_email on public.ai_team_enrollments (email);
-- The portal reads with the student's own sign-in: only their own row, and nobody writes from a browser.
alter table public.ai_team_enrollments enable row level security;
create policy "Students can read their own enrollment" on public.ai_team_enrollments
  for select to authenticated using (lower(auth.jwt() ->> 'email') = email);
