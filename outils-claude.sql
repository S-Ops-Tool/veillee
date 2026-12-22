-- Active les six fonctions Claude. À exécuter une fois dans Supabase > SQL Editor.
begin;
create function private.ai_gate(u uuid) returns text language plpgsql security definer set search_path = '' as $$
declare s private.ai_settings;
begin
  select * into s from private.ai_settings;
  if not exists (select 1 from public.profiles where id = u) then return 'forbidden'; end if;
  if not s.enabled then return 'off'; end if;
  if exists (select 1 from private.ai_off where user_id = u) then return 'not_allowed'; end if;
  if (select coalesce(sum(cost), 0) from private.ai_log where at >= date_trunc('month', now())) >= s.budget then return 'budget'; end if;
  if coalesce((select n from private.ai_usage where user_id = u and day = current_date), 0) >= s.per_day then return 'limit'; end if;
  return null;
end $$;
create function private.ai_count(u uuid) returns void language sql security definer set search_path = '' as $$
  insert into private.ai_usage as z (user_id, n) values (u, 1) on conflict (user_id, day) do update set n = z.n + 1 $$;
create function private.ai_text(h public.messages) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(h.body, case when h.wiki is not null then '[Fiche Wikipédia : ' || coalesce(h.wiki->>'title', '') || '] ' || coalesce(h.wiki->>'text', '')
    when h.image_path is not null then '[Photo]' when h.file_type like 'audio/%' then '[Message vocal, non lisible]' else '[Fichier non lisible : ' || coalesce(h.file_name, '') || ']' end) $$;
revoke all on function private.ai_gate(uuid), private.ai_count(uuid), private.ai_text(public.messages) from public;

-- Conversation avec Claude, ou groupe où Claude est présent et où la personne écrit @Claude
create or replace function public.ai_begin(r uuid, u uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a uuid; q public.messages; grp boolean; e text;
begin
  select id into a from private.ai limit 1;
  select x.is_group into grp from public.rooms x join public.room_members m on m.room_id = x.id and m.user_id = u
    join public.room_members k on k.room_id = x.id and k.user_id = a where x.id = r;
  if grp is null then return '{"error":"forbidden"}'; end if;
  e := private.ai_gate(u); if e is not null then return jsonb_build_object('error', e); end if;
  select * into q from public.messages where room_id = r and (expires_at is null or expires_at > now()) and (not grp or (sender = u and body ~* '@claude')) order by id desc limit 1;
  if q.id is null or q.sender <> u then return '{"error":"nothing"}'; end if;
  insert into private.ai_claim values (q.id) on conflict do nothing;
  if not found then return '{"error":"nothing"}'; end if;
  perform private.ai_count(u);
  update public.room_members set last_read_at = clock_timestamp() where room_id = r and user_id = a;
  return jsonb_build_object('claim', q.id, 'group', grp, 'name', (select name from public.profiles where id = u), 'history',
    (select jsonb_agg(jsonb_build_object('ai', h.sender = a, 'from', (select name from public.profiles p where p.id = h.sender), 'text', private.ai_text(h),
        'image', case when not grp or h.id = q.id or h.id = q.reply_to then h.image_path end) order by h.id)
     from (select m.* from public.messages m where m.room_id = r and m.id <= q.id and (m.expires_at is null or m.expires_at > now()) order by m.id desc limit 20) h0
     join public.messages h on h.id = h0.id));
end $$;
create function public.ai_reply_to(r uuid, t text, m bigint) returns void language sql security definer set search_path = '' as $$
  insert into public.messages (room_id, sender, body, reply_to) select r, id, left(t, 4000), m from private.ai limit 1 $$;

-- Outils privés : le résultat ne revient qu'à la personne qui demande
create function public.ai_tool(u uuid, kind text, r uuid, m bigint, since timestamptz) returns jsonb language plpgsql security definer set search_path = '' as $$
declare a uuid; e text; x public.messages; j jsonb;
begin
  select id into a from private.ai limit 1;
  e := private.ai_gate(u); if e is not null then return jsonb_build_object('error', e); end if;
  if kind = 'write' then j := '{}';
  elsif kind = 'summary' then
    -- seulement dans un groupe où Claude est présent, donc visible de tous
    if not exists (select 1 from public.rooms g join public.room_members p on p.room_id = g.id and p.user_id = u join public.room_members k on k.room_id = g.id and k.user_id = a where g.id = r and g.is_group)
      then return '{"error":"forbidden"}'; end if;
    select jsonb_build_object('lines', jsonb_agg(jsonb_build_object('from', (select name from public.profiles p where p.id = h.sender), 'at', h.created_at, 'text', left(private.ai_text(h), 1500)) order by h.id)) into j
      from (select z.id from public.messages z where z.room_id = r and (z.expires_at is null or z.expires_at > now()) and (since is null or z.created_at > since)
        and not exists (select 1 from public.hidden d where d.message_id = z.id and d.user_id = u) order by z.id desc limit 120) h0
      join public.messages h on h.id = h0.id;
    if j->'lines' = 'null'::jsonb then return '{"error":"nothing"}'; end if;
  else
    select z.* into x from public.messages z join public.room_members k on k.room_id = z.room_id and k.user_id = u where z.id = m and (z.expires_at is null or z.expires_at > now());
    if x.id is null then return '{"error":"forbidden"}'; end if;
    j := jsonb_build_object('text', private.ai_text(x), 'image', x.image_path, 'at', x.created_at);
  end if;
  perform private.ai_count(u);
  return j;
end $$;

-- Présence de Claude dans un groupe : annoncée à tous, retirable par chaque membre
create function private.on_join_ai() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.ai where id = new.user_id) and exists (select 1 from public.rooms where id = new.room_id and is_group) then
    insert into public.messages (room_id, sender, body) values (new.room_id, new.user_id, 'Bonjour à tous, je suis Claude, une IA. Écrivez @Claude dans un message et je vous répondrai ici.' || E'\n\n' ||
      'À savoir : quand quelqu’un m’appelle ou demande un résumé, les derniers messages du groupe sont envoyés à Anthropic. Le reste du temps, je ne lis rien. Chacun peut me retirer dans les infos du groupe.');
  end if;
  return null;
end $$;
create trigger com_join_ai after insert on public.room_members for each row execute function private.on_join_ai();
create function public.remove_ai(r uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(r) or not exists (select 1 from public.rooms where id = r and is_group) then raise exception 'forbidden'; end if;
  delete from public.room_members where room_id = r and user_id in (select id from private.ai);
end $$;
revoke all on function public.ai_reply_to(uuid,text,bigint), public.ai_tool(uuid,text,uuid,bigint,timestamptz), public.remove_ai(uuid) from public, anon, authenticated;
grant execute on function public.ai_reply_to(uuid,text,bigint), public.ai_tool(uuid,text,uuid,bigint,timestamptz) to service_role;
grant execute on function public.remove_ai(uuid) to authenticated;
commit;
select 'Fonctions Claude installées' as resultat;
