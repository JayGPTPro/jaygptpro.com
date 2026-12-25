-- Who registered for which webinar, and where they came from.
-- Only the service role (server side) can read or write. There are no public policies on purpose.
begin;
create table public.webinar_registrations (
  id uuid primary key default gen_random_uuid(),
  registered_at timestamptz not null default now(),
  zoom_meeting_id text not null,
  session_start timestamptz not null,
  first_name text not null,
  email text not null,
  zoom_registrant_id text,
  utm jsonb not null default '{}',
  unique (zoom_meeting_id, email)
);
alter table public.webinar_registrations enable row level security;
revoke all on public.webinar_registrations from public, anon, authenticated;
grant select, insert, update, delete on public.webinar_registrations to service_role;

-- For the Supabase dashboard: how many people came from each source.
create view public.webinar_registrations_by_source with (security_invoker = true) as
select session_start, coalesce(utm->>'source', 'direct') as source, coalesce(utm->>'campaign', '') as campaign, count(*) as people
from public.webinar_registrations group by 1, 2, 3 order by 1, 4 desc;
revoke all on public.webinar_registrations_by_source from public, anon, authenticated;
grant select on public.webinar_registrations_by_source to service_role;
commit;
