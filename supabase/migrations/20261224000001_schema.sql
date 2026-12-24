-- Tinselby: tables and row level security.
--
-- Two rules keep this safe:
--   1. Browsers can only SELECT, and row level security decides which rows.
--   2. Every write goes through a function in the next migration, which checks
--      who is calling and whether the move is legal.
-- Secrets live in their own tables so a policy can hide the whole row.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.exchanges (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('santa', 'elephant')),
  status text not null default 'open' check (status in ('open', 'drawn', 'revealed', 'playing', 'finished')),
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  theme text not null default '' check (char_length(theme) <= 80),
  host_name text not null check (char_length(host_name) between 1 and 40),
  code text not null unique,
  event_at timestamptz not null,
  register_by timestamptz not null,
  budget_min numeric(12, 2) check (budget_min >= 0),
  budget_max numeric(12, 2) check (budget_max >= 0),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  rules jsonb not null default '{}',
  created_by uuid not null,
  created_at timestamptz not null default now(),
  check (register_by <= event_at),
  check (budget_min is null or budget_max is null or budget_min <= budget_max)
);
create index on public.exchanges (created_by);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  blurb text not null default '' check (char_length(blurb) <= 140),
  villager text not null check (villager in ('penguin', 'snowman', 'gingerbread', 'fox', 'bear', 'cat', 'reindeer', 'robin')),
  scarf text not null check (scarf in ('cranberry', 'evergreen', 'butter', 'midnight', 'plum', 'sage')),
  is_host boolean not null default false,
  playing boolean not null default true,
  has_list boolean not null default false,
  has_gift boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (exchange_id, id)
);
create unique index participants_name on public.participants (exchange_id, lower(name));
create unique index participants_one_host on public.participants (exchange_id) where is_host;

-- Which signed-in browsers may act as which participant.
create table public.participant_devices (
  participant_id uuid not null,
  exchange_id uuid not null,
  user_id uuid not null,
  primary key (exchange_id, user_id),
  foreign key (exchange_id, participant_id) references public.participants (exchange_id, id) on delete cascade
);
create index on public.participant_devices (user_id);
create index on public.participant_devices (participant_id);

create table public.participant_emails (
  participant_id uuid primary key references public.participants on delete cascade,
  email text not null check (char_length(email) <= 200)
);

-- One-time keys for moving to another device. Only a hash is kept.
create table public.return_keys (
  participant_id uuid primary key references public.participants on delete cascade,
  hash bytea not null unique,
  created_at timestamptz not null default now()
);

-- One row per section, so each can have its own audience.
create table public.preferences (
  participant_id uuid not null references public.participants on delete cascade,
  section text not null check (section in ('tastes', 'wishes', 'limits')),
  visibility text not null check (visibility in ('everyone', 'santa', 'host', 'date', 'me')),
  visible_from timestamptz,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (participant_id, section),
  check (visibility <> 'date' or visible_from is not null)
);

create table public.exclusions (
  exchange_id uuid not null,
  a uuid not null,
  b uuid not null,
  primary key (exchange_id, a, b),
  check (a < b),
  foreign key (exchange_id, a) references public.participants (exchange_id, id) on delete cascade,
  foreign key (exchange_id, b) references public.participants (exchange_id, id) on delete cascade
);

create table public.assignments (
  exchange_id uuid not null,
  giver_id uuid primary key,
  recipient_id uuid not null unique,
  opened_at timestamptz,
  check (giver_id <> recipient_id),
  foreign key (exchange_id, giver_id) references public.participants (exchange_id, id) on delete cascade,
  foreign key (exchange_id, recipient_id) references public.participants (exchange_id, id) on delete cascade
);
create index on public.assignments (exchange_id);

create table public.gift_costs (
  participant_id uuid primary key references public.participants on delete cascade,
  amount numeric(12, 2) check (amount >= 0),
  stage text not null default 'looking' check (stage in ('looking', 'bought', 'wrapped'))
);

-- The outside of a parcel: everyone may see it.
create table public.gifts (
  id uuid primary key default gen_random_uuid(),
  exchange_id uuid not null references public.exchanges on delete cascade,
  wrap smallint not null check (wrap between 0 and 7),
  hint text not null default '' check (char_length(hint) <= 60),
  holder_id uuid references public.participants on delete set null,
  steals int not null default 0,
  opened boolean not null default false
);
create index on public.gifts (exchange_id);
create unique index gifts_one_each on public.gifts (holder_id) where holder_id is not null;

-- The inside of a parcel, including who brought it.
create table public.gift_details (
  gift_id uuid primary key references public.gifts on delete cascade,
  brought_by uuid not null unique references public.participants on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  category text not null check (category in ('tech', 'books', 'clothing', 'food', 'coffee', 'gaming', 'art', 'home', 'experiences', 'sports', 'beauty', 'misc')),
  value numeric(12, 2) check (value >= 0),
  vibe text check (vibe in ('funny', 'practical', 'desirable')),
  image text check (image is null or (char_length(image) <= 24000 and image ~ '^data:image/png;base64,[A-Za-z0-9+/=]+$'))
);

create table public.games (
  exchange_id uuid primary key references public.exchanges on delete cascade,
  version int not null default 1,
  turn_order uuid[] not null,
  turn int not null default 0,
  active_id uuid,
  phase text not null default 'turns' check (phase in ('turns', 'final', 'done')),
  hot uuid[] not null default '{}'
);

create table public.moves (
  id bigint generated always as identity primary key,
  exchange_id uuid not null references public.exchanges on delete cascade,
  turn int not null,
  kind text not null check (kind in ('open', 'steal', 'swap', 'keep', 'skip')),
  actor_id uuid not null,
  gift_id uuid,
  from_id uuid,
  by_host boolean not null default false,
  at timestamptz not null default now()
);
create index on public.moves (exchange_id, id);

-- A counter that ticks on every change. Browsers listen to this and nothing else.
create table public.pulses (
  exchange_id uuid primary key references public.exchanges on delete cascade,
  beat bigint not null default 0
);

/* ---------- Who is asking? ---------- */

create function private.me(p_exchange uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select participant_id from public.participant_devices where exchange_id = p_exchange and user_id = (select auth.uid())
$$;

create function private.is_host(p_exchange uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.participants where id = private.me(p_exchange) and is_host)
$$;

create function private.exchange_of(p_participant uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select exchange_id from public.participants where id = p_participant
$$;

create function private.can_read_section(p_participant uuid, p_visibility text, p_from timestamptz) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when private.me(p.exchange_id) is null then false
    when private.me(p.exchange_id) = p.id then true
    when p_visibility = 'everyone' then true
    when p_visibility = 'host' then private.is_host(p.exchange_id)
    when p_visibility = 'date' then p_from <= now()
    when p_visibility = 'santa' then exists (
      select 1 from public.assignments a join public.exchanges x on x.id = a.exchange_id
      where a.giver_id = private.me(p.exchange_id) and a.recipient_id = p.id and x.status = 'revealed')
    else false end
  from public.participants p where p.id = p_participant
$$;

create function private.can_read_gift(p_gift uuid, p_brought_by uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.me(g.exchange_id) is not null
     and (g.opened or p_brought_by = private.me(g.exchange_id) or not coalesce((x.rules ->> 'wrapped')::boolean, true))
  from public.gifts g join public.exchanges x on x.id = g.exchange_id where g.id = p_gift
$$;

create function private.revealed(p_exchange uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.exchanges where id = p_exchange and status = 'revealed')
$$;

/* ---------- Row level security ---------- */

do $$
declare t text;
begin
  foreach t in array array['exchanges', 'participants', 'participant_devices', 'participant_emails', 'return_keys', 'preferences',
    'exclusions', 'assignments', 'gift_costs', 'gifts', 'gift_details', 'games', 'moves', 'pulses'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    if t <> 'return_keys' then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
end $$;

create policy members on public.exchanges for select to authenticated using (private.me(id) is not null);
create policy members on public.participants for select to authenticated using (private.me(exchange_id) is not null);
create policy own on public.participant_devices for select to authenticated using (user_id = (select auth.uid()));
create policy self_or_host on public.participant_emails for select to authenticated
  using (participant_id = private.me(private.exchange_of(participant_id)) or private.is_host(private.exchange_of(participant_id)));
create policy audience on public.preferences for select to authenticated using (private.can_read_section(participant_id, visibility, visible_from));
create policy host on public.exclusions for select to authenticated using (private.is_host(exchange_id));
-- The heart of Secret Santa: a pairing is visible to its giver, after the reveal, and to nobody else. Not even the host.
create policy giver on public.assignments for select to authenticated using (giver_id = private.me(exchange_id) and private.revealed(exchange_id));
create policy own on public.gift_costs for select to authenticated using (participant_id = private.me(private.exchange_of(participant_id)));
create policy members on public.gifts for select to authenticated using (private.me(exchange_id) is not null);
create policy unwrapped on public.gift_details for select to authenticated using (private.can_read_gift(gift_id, brought_by));
create policy members on public.games for select to authenticated using (private.me(exchange_id) is not null);
create policy members on public.moves for select to authenticated using (private.me(exchange_id) is not null);
create policy members on public.pulses for select to authenticated using (private.me(exchange_id) is not null);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.pulses;
  end if;
end $$;
