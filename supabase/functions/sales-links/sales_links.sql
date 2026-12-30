-- Sales links of the AI Team Challenge (jaycademy.com/duet and its other addresses).
-- Two tables of their own. Nothing here reads or changes buyers, payments or any older table.
create table if not exists public.sales_links (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel ~ '^[a-z][a-z0-9-]{0,30}$'),
  code text not null default '' check (code ~ '^[a-z0-9-]{0,30}$'),   -- '' = the main link of the channel
  name text not null default '' check (length(name) <= 120),
  used_for text not null default '' check (length(used_for) <= 2000), -- who got it, where it was shared
  notes text not null default '' check (length(notes) <= 4000),
  cost numeric(10,2) not null default 0 check (cost >= 0),            -- US dollars
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (channel, code)
);
-- One counter per link and day (Israel time). No visitor is stored, not even as a hash.
create table if not exists public.sales_link_days (
  channel text not null,
  code text not null default '',
  day date not null,
  visits integer not null default 0,
  visitors integer not null default 0,   -- first time this browser opened this link
  pay1 integer not null default 0,       -- taps through to payment, group 1
  pay2 integer not null default 0,
  primary key (channel, code, day)
);
alter table public.sales_links enable row level security;
alter table public.sales_link_days enable row level security;
-- No policies on purpose: only the sales-links function (service role) reads and writes.

create or replace function public.sales_link_hit(p_channel text, p_code text, p_kind text, p_new boolean, p_group integer)
returns void language plpgsql set search_path = public as $$
declare c text := coalesce(p_code, '');
begin
  if not exists (select 1 from sales_links l where l.channel = p_channel and l.code = '') then return; end if;
  if c <> '' and not exists (select 1 from sales_links l where l.channel = p_channel and l.code = c) then c := ''; end if;
  insert into sales_link_days as d (channel, code, day, visits, visitors, pay1, pay2)
  values (p_channel, c, (now() at time zone 'Asia/Jerusalem')::date,
    (p_kind = 'visit')::int, (p_kind = 'visit' and p_new)::int,
    (p_kind = 'pay' and p_group = 1)::int, (p_kind = 'pay' and p_group = 2)::int)
  on conflict (channel, code, day) do update set visits = d.visits + excluded.visits,
    visitors = d.visitors + excluded.visitors, pay1 = d.pay1 + excluded.pay1, pay2 = d.pay2 + excluded.pay2;
end $$;

-- Everything the board shows, in one answer (a plain select stops at 1,000 rows).
create or replace function public.sales_link_board() returns json language sql stable set search_path = public as $$
  select json_build_object(
    'links', (select coalesce(json_agg(l order by l.created_at, l.channel), '[]') from sales_links l),
    'days', (select coalesce(json_agg(d order by d.day), '[]') from sales_link_days d))
$$;
revoke all on function public.sales_link_hit(text, text, text, boolean, integer) from public, anon, authenticated;
revoke all on function public.sales_link_board() from public, anon, authenticated;
grant execute on function public.sales_link_hit(text, text, text, boolean, integer) to service_role;
grant execute on function public.sales_link_board() to service_role;

insert into public.sales_links (channel, name) values
  ('site', 'האתר וכל השאר'), ('whatsapp', 'קבוצות וואטסאפ'), ('email', 'המיילים שלי'),
  ('kevin', 'קווין קינג'), ('webinar', 'וובינרים'), ('social', 'רשתות חברתיות')
on conflict (channel, code) do nothing;
