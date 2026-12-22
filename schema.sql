-- Communication : à exécuter UNE fois dans Supabase > SQL Editor.
-- La dernière ligne affiche le code d'invitation à donner à vos proches.

create schema if not exists private;
revoke all on schema private from public;
create table private.invite (code text primary key);
insert into private.invite values (substr(replace(gen_random_uuid()::text,'-',''),1,12));

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 40)
);
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text check (char_length(name) <= 60),
  is_group boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.room_members (
  room_id uuid not null references public.rooms on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create table public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms on delete cascade,
  sender uuid not null default auth.uid() references public.profiles on delete cascade,
  body text check (char_length(body) <= 4000),
  image_path text,
  wiki jsonb check (pg_column_size(wiki) < 8000),
  created_at timestamptz not null default now(),
  check (body is not null or image_path is not null or wiki is not null)
);
create index on public.messages (room_id, id desc);
create index on public.room_members (user_id);
create table public.reactions (
  message_id bigint not null references public.messages on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  emoji text not null check (char_length(emoji) <= 8),
  primary key (message_id, user_id)
);

-- Inscription refusée sans le bon code d'invitation
create function private.on_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.invite
                 where code = lower(trim(new.raw_user_meta_data->>'invite'))) then
    raise exception 'invalid invite';
  end if;
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'Invité'),40));
  return new;
end $$;
create trigger veillee_signup after insert on auth.users
for each row execute function private.on_signup();

create function public.is_member(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.room_members where room_id = r and user_id = auth.uid())
$$;

create function public.create_room(room_name text, others uuid[], grp boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r uuid; me uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles where id = me) then raise exception 'forbidden'; end if;
  others := array(select distinct o from unnest(others) o where o <> me);
  if cardinality(others) = 0 then raise exception 'no member'; end if;
  if not grp then
    if cardinality(others) <> 1 then raise exception 'one member expected'; end if;
    select a.room_id into r from public.room_members a
      join public.room_members b on b.room_id = a.room_id and b.user_id = others[1]
      join public.rooms x on x.id = a.room_id and not x.is_group
      where a.user_id = me limit 1;
    if r is not null then return r; end if;
  end if;
  insert into public.rooms (name, is_group)
    values (case when grp then left(coalesce(nullif(trim(room_name),''),'Groupe'),60) end, grp) returning id into r;
  insert into public.room_members (room_id, user_id) select r, u from unnest(others || me) u;
  return r;
end $$;

create function public.mark_read(r uuid) returns void
language sql security definer set search_path = '' as $$
  update public.room_members set last_read_at = now() where room_id = r and user_id = auth.uid()
$$;

create function public.my_rooms() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'is_group', r.is_group, 'created_at', r.created_at,
    'reads', (select jsonb_object_agg(m.user_id, m.last_read_at) from public.room_members m where m.room_id = r.id),
    'last', (select to_jsonb(x) from public.messages x where x.room_id = r.id order by x.id desc limit 1),
    'unread', (select count(*) from public.messages x where x.room_id = r.id and x.sender <> auth.uid()
               and x.created_at > (select last_read_at from public.room_members m where m.room_id = r.id and m.user_id = auth.uid()))
  )), '[]'::jsonb)
  from public.rooms r where public.is_member(r.id)
$$;

-- Droits : chacun ne voit que ses propres conversations
revoke all on public.profiles, public.rooms, public.room_members, public.messages, public.reactions from anon, authenticated;
grant select on public.profiles, public.rooms, public.room_members, public.messages, public.reactions to authenticated;
grant insert (room_id, body, image_path, wiki), delete on public.messages to authenticated;
grant insert (message_id, emoji), update (emoji), delete on public.reactions to authenticated;
revoke all on function public.is_member(uuid), public.create_room(text,uuid[],boolean), public.mark_read(uuid), public.my_rooms() from public, anon;
grant execute on function public.is_member(uuid), public.create_room(text,uuid[],boolean), public.mark_read(uuid), public.my_rooms() to authenticated;

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.reactions enable row level security;

create policy p1 on public.profiles for select to authenticated using (true);
create policy r1 on public.rooms for select to authenticated using (public.is_member(id));
create policy m1 on public.room_members for select to authenticated using (public.is_member(room_id));
create policy g1 on public.messages for select to authenticated using (public.is_member(room_id));
create policy g2 on public.messages for insert to authenticated with check (sender = auth.uid() and public.is_member(room_id));
create policy g3 on public.messages for delete to authenticated using (sender = auth.uid());
create policy e1 on public.reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id));
create policy e2 on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.messages m where m.id = message_id));
create policy e3 on public.reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy e4 on public.reactions for delete to authenticated using (user_id = auth.uid());

-- Photos : stockage privé, rangé par conversation
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg']);
create policy veillee_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy veillee_photo_add on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.is_member(((storage.foldername(name))[1])::uuid));

-- Temps réel
alter publication supabase_realtime add table public.messages, public.reactions, public.room_members;

select code as "Code d'invitation" from private.invite;
