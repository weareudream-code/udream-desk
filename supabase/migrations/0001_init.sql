-- UDREAM Desk schema: one agency account runs many businesses.
-- Every row belongs to a business; access is granted through memberships.

create extension if not exists pgcrypto;

create table businesses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]{3,60}$'),
  name text not null,
  timezone text not null default 'America/Los_Angeles',
  hours jsonb not null default '{}'::jsonb,
  slot_minutes int not null default 60 check (slot_minutes between 15 and 240),
  bays int not null default 1 check (bays between 1 and 50),
  booking_window_days int not null default 14,
  services jsonb not null default '[]'::jsonb,
  languages text[] not null default array['en'],
  greeting text not null default 'Hi! How can I help?',
  extra_instructions text not null default '',
  tool_call_cap int not null default 6 check (tool_call_cap between 2 and 12),
  twilio_number text unique,
  created_at timestamptz not null default now()
);

create table memberships (
  user_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','agency','staff')),
  primary key (user_id, business_id)
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name text,
  phone text,
  vehicle text,
  created_at timestamptz not null default now(),
  unique (business_id, phone)
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  channel text not null check (channel in ('web','sms','voice')),
  external_id text not null,
  status text not null default 'open' check (status in ('open','booked','handed_off','resolved')),
  language text,
  summary text,
  ai_paused boolean not null default false,
  turn int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on conversations (business_id, updated_at desc);
create index on conversations (business_id, channel, external_id);

create table messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null check (role in ('customer','assistant','staff','tool','system')),
  content text not null,
  tool_name text,
  tool_input jsonb,
  tool_output jsonb,
  tool_ok boolean,
  created_at timestamptz not null default now()
);
create index on messages (conversation_id, id);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  customer_id uuid references customers(id) on delete set null,
  customer_name text not null,
  phone text not null,
  date date not null,
  time text not null check (time ~ '^\d{2}:\d{2}$'),
  service text not null,
  source text not null default 'staff' check (source in ('ai','staff')),
  status text not null default 'booked' check (status in ('booked','cancelled')),
  confirmation text not null,
  created_at timestamptz not null default now(),
  unique (business_id, confirmation)
);
create index on appointments (business_id, date) where status = 'booked';

create table holds (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  created_turn int not null,
  created_at_ms bigint not null,
  customer_name text not null,
  phone text not null,
  date date not null,
  time text not null,
  service text not null
);

-- Keep conversations.updated_at fresh so the inbox sorts by activity.
create function touch_conversation() returns trigger language plpgsql as $$
begin
  update conversations set updated_at = now() where id = new.conversation_id;
  return new;
end $$;
create trigger messages_touch after insert on messages for each row execute function touch_conversation();

-- Row level security: members see only their businesses' data.
create function is_member(b uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where business_id = b and user_id = auth.uid());
$$;

alter table businesses enable row level security;
alter table memberships enable row level security;
alter table customers enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table appointments enable row level security;
alter table holds enable row level security;

create policy "members read business" on businesses for select using (is_member(id));
create policy "owners update business" on businesses for update using (
  exists (select 1 from memberships where business_id = id and user_id = auth.uid() and role in ('owner','agency'))
);
create policy "read own memberships" on memberships for select using (user_id = auth.uid());
create policy "members customers" on customers for all using (is_member(business_id)) with check (is_member(business_id));
create policy "members conversations" on conversations for all using (is_member(business_id)) with check (is_member(business_id));
create policy "members messages" on messages for all using (
  exists (select 1 from conversations c where c.id = conversation_id and is_member(c.business_id))
) with check (
  exists (select 1 from conversations c where c.id = conversation_id and is_member(c.business_id))
);
create policy "members appointments" on appointments for all using (is_member(business_id)) with check (is_member(business_id));
-- holds are only touched by the server (service role); no user policy.

-- Creating a business is done through this function so the creator becomes its owner.
create function create_business(p_slug text, p_name text) returns uuid language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into businesses (slug, name) values (p_slug, p_name) returning id into bid;
  insert into memberships (user_id, business_id, role) values (auth.uid(), bid, 'agency');
  return bid;
end $$;
