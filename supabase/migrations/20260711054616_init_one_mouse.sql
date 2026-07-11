create schema if not exists private;

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{5}$'),
  host_user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'briefing', 'work', 'inspection', 'results', 'expired')),
  seed bigint not null,
  version integer not null default 0,
  current_day smallint not null default 1 check (current_day between 1 and 3),
  host_lease_until timestamptz not null default (now() + interval '20 seconds'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 minutes')
);

create table public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 18),
  color text not null check (color ~ '^#[0-9A-Fa-f]{6}$'),
  score integer not null default 0,
  joined_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table public.player_secrets (
  room_id uuid not null,
  user_id uuid not null,
  secret_task_id text not null,
  completed boolean not null default false,
  primary key (room_id, user_id),
  foreign key (room_id, user_id) references public.room_players(room_id, user_id) on delete cascade
);

create table public.round_snapshots (
  room_id uuid not null references public.rooms(id) on delete cascade,
  version integer not null,
  phase text not null check (phase in ('lobby', 'briefing', 'work', 'inspection', 'results')),
  deadline_at timestamptz,
  state jsonb not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, version)
);

create index rooms_code_active_idx on public.rooms(code, expires_at) where status <> 'expired';
create index room_players_user_idx on public.room_players(user_id, room_id);
create index round_snapshots_latest_idx on public.round_snapshots(room_id, version desc);

create or replace function private.enforce_room_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.room_players where room_id = new.room_id) >= 6 then
    raise exception 'room_full' using errcode = 'P0001';
  end if;
  if not exists (
    select 1 from public.rooms
    where id = new.room_id and status in ('lobby', 'briefing', 'work') and expires_at > now()
  ) then
    raise exception 'room_unavailable' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_room_capacity() from public;

create trigger enforce_room_capacity_before_join
before insert on public.room_players
for each row execute function private.enforce_room_capacity();

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.player_secrets enable row level security;
alter table public.round_snapshots enable row level security;

create or replace function private.is_room_member(check_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.room_players
    where room_id = check_room_id and user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_room_member(uuid) from public;
grant execute on function private.is_room_member(uuid) to authenticated;

create policy "authenticated users create their rooms"
on public.rooms for insert to authenticated
with check ((select auth.uid()) = host_user_id);

create policy "open lobbies or members read rooms"
on public.rooms for select to authenticated
using ((status = 'lobby' and expires_at > now()) or (select private.is_room_member(id)));

create policy "host updates room"
on public.rooms for update to authenticated
using ((select auth.uid()) = host_user_id)
with check ((select auth.uid()) = host_user_id);

create policy "members read roster"
on public.room_players for select to authenticated
using ((select private.is_room_member(room_id)) or user_id = (select auth.uid()));

create policy "players join open rooms"
on public.room_players for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.rooms where id = room_id and status = 'lobby' and expires_at > now())
);

create policy "players update own presence"
on public.room_players for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "players leave room"
on public.room_players for delete to authenticated
using (user_id = (select auth.uid()));

create policy "players read only own secret"
on public.player_secrets for select to authenticated
using (user_id = (select auth.uid()));

create policy "players create only own secret"
on public.player_secrets for insert to authenticated
with check (user_id = (select auth.uid()) and (select private.is_room_member(room_id)));

create policy "players update only own secret"
on public.player_secrets for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "members read snapshots"
on public.round_snapshots for select to authenticated
using ((select private.is_room_member(room_id)));

create policy "host writes snapshots"
on public.round_snapshots for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.rooms where id = room_id and host_user_id = (select auth.uid()))
);

create policy "room members receive broadcasts"
on realtime.messages for select to authenticated
using (
  exists (
    select 1 from public.rooms
    where code = (select realtime.topic())
      and (select private.is_room_member(id))
  )
);

create policy "room members send broadcasts"
on realtime.messages for insert to authenticated
with check (
  exists (
    select 1 from public.rooms
    where code = (select realtime.topic())
      and (select private.is_room_member(id))
  )
);

grant select, insert, update on public.rooms to authenticated;
grant select, insert, update, delete on public.room_players to authenticated;
grant select, insert, update on public.player_secrets to authenticated;
grant select, insert on public.round_snapshots to authenticated;
