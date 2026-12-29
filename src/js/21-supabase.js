// ---------- Supabase ----------
function real(sb) {
  const ok = ({ data, error }) => {
      if (error) throw error;
      return data;
    },
    urls = {};
  let ch;
  const url = async (b, p, dl) => {
    const k = b + p + (dl ? 'd' : ''),
      u = urls[k];
    if (u && u.x > Date.now()) return u.u;
    const d = ok(await sb.storage.from(b).createSignedUrl(p, 3600, dl ? { download: dl } : undefined));
    urls[k] = { u: d.signedUrl, x: Date.now() + 3e6 };
    return d.signedUrl;
  };
  const quotes = async (l) => {
    const by = Object.fromEntries(l.map((m) => [m.id, m])),
      q = [...new Set(l.map((m) => m.reply_to).filter((i) => i && !by[i]))];
    if (q.length) ok(await sb.from('messages').select('*').in('id', q)).forEach((m) => (by[m.id] = m));
    l.forEach((m) => {
      m.quote = by[m.reply_to];
      m.star = m.stars?.length > 0;
      for (const k of ['polls', 'expenses', 'keeps']) if (Array.isArray(m[k])) m[k] = m[k][0] || null;
      m.poll_votes = m.polls?.poll_votes || [];
    });
    return l;
  };
  return {
    people: async () => {
      const l = ok(await sb.from('profiles').select('id,name,is_ai,is_bot,avatar'));
      ai = l.find((p) => p.is_ai)?.id;
      bots = new Set(l.filter((p) => p.is_bot).map((p) => p.id));
      await Promise.all(
        l.map(async (p) => {
          if (p.avatar) pics[p.id] = await url('avatars', p.avatar).catch(() => pics[p.id]);
        }),
      );
      return Object.fromEntries(l.map((p) => [p.id, p.name]));
    },
    ask: async (room, lire) => ok(await sb.functions.invoke('assistant', { body: { room, lire } })),
    rooms: async () => ok(await sb.rpc('my_rooms')),
    msgs: async (r, b) => {
      let q = sb
        .from('messages')
        .select(
          '*,reactions(user_id,emoji),stars(user_id),polls(question,options,multi,starts_at,place,kind,poll_votes(user_id,choice),event_guests(id,name,choice)),expenses(*),keeps(kept_by),translations(lang,text,src)',
        )
        .eq('room_id', r)
        .order('id', { ascending: false })
        .limit(60);
      if (b) q = q.lt('id', b);
      return quotes(ok(await q).reverse());
    },
    send: async (r, m) => ok(await sb.from('messages').insert({ room_id: r, ...m })),
    del: async (m) => ok(await sb.from('messages').delete().eq('id', m.id)),
    react: async (id, e) => {
      ok(await sb.from('reactions').delete().eq('message_id', id).eq('user_id', me));
      if (e) ok(await sb.from('reactions').insert({ message_id: id, emoji: e }));
    },
    upload: async (r, b) => {
      const p = r + '/' + crypto.randomUUID() + '.jpg';
      ok(await sb.storage.from('photos').upload(p, b, { contentType: 'image/jpeg' }));
      return p;
    },
    img: (p) => url('photos', p),
    file: (p, dl) => url('files', p, dl),
    put: async (r, b, x) => {
      const p = r + '/' + crypto.randomUUID() + '.' + x;
      ok(await sb.storage.from('files').upload(p, b, { contentType: b.type || 'application/octet-stream' }));
      return p;
    },
    edit: async (m, t) => ok(await sb.rpc('edit_message', { m, t })),
    mute: async (r, m) => ok(await sb.rpc('set_muted', { r, m })),
    rename: async (r, t) => ok(await sb.rpc('rename_room', { r, t })),
    addm: async (r, ids) => ok(await sb.rpc('add_members', { r, ids })),
    leave: async (r) => ok(await sb.rpc('leave_room', { r })),
    ...(TOOLS
      ? {
          tool: async (b) => ok(await sb.functions.invoke('assistant', { body: b })),
          noai: async (r) => ok(await sb.rpc('remove_ai', { r })),
        }
      : {}),
    archive: async (r, v) => ok(await sb.rpc('archive_room', { r, v })),
    clear: async (r) => ok(await sb.rpc('clear_room', { r })),
    poll: async (r, q, opts, many) => ok(await sb.rpc('create_poll', { r, q, opts, many })),
    addExp: async (r, x) =>
      ok(
        await sb.rpc('add_expense', {
          r,
          title: x.title,
          amount: x.amount,
          cur: x.cur,
          payer: x.payer,
          split: x.split,
          day: x.day || null,
          image: x.image || null,
          refund: !!x.refund,
        }),
      ),
    expenses: async (r) => ok(await sb.rpc('room_expenses', { r })),
    mkList: async (r, title, items) => ok(await sb.rpc('create_list', { r, title, items })),
    tick: async (m, i, done) => ok(await sb.rpc('list_tick', { m, i, done })),
    addItem: async (m, item) => ok(await sb.rpc('list_add', { m, item })),
    mkDraw: async (r, title, who) => ok(await sb.rpc('create_draw', { r, title, who })),
    myDraw: async (m) => ok(await sb.rpc('my_draw', { m })),
    keep: async (m, on_) => ok(await sb.rpc('keep', { m, on_ })),
    album: async (r) => {
      let q = sb
        .from('keeps')
        .select('created_at,messages!inner(*,expenses(message_id))')
        .order('message_id', { ascending: false })
        .limit(300);
      if (r) q = q.eq('messages.room_id', r);
      return ok(await q).map((k) => ({
        ...k.messages,
        expenses: Array.isArray(k.messages.expenses) ? k.messages.expenses[0] : k.messages.expenses,
      }));
    },
    map: async (id) => ok(await sb.functions.invoke('carte', { body: { id } })),
    roomLang: async (r, l) => ok(await sb.rpc('set_room_lang', { r, l })),
    ...(TOOLS ? { outils: async (b) => ok(await sb.functions.invoke('outils', { body: b })) } : {}),
    event: async (r, title, at, lieu, label) =>
      ok(await sb.rpc('create_event', { r, title, at, lieu, label })),
    eventLink: async (m, stop) => ok(await sb.rpc('event_link', { m, stop: !!stop })),
    guestDrop: async (g) => ok(await sb.rpc('event_guest_drop', { g })),
    vote: async (m, choices) => ok(await sb.rpc('vote', { m, choices })),
    calls: async () =>
      ok(
        await sb
          .from('messages')
          .select('id,room_id,sender,body,created_at')
          .like('body', '_ Appel %')
          .order('id', { ascending: false })
          .limit(100),
      ),
    say2: async (m, t) => ok(await sb.rpc('set_transcript', { m, t })),
    backup: async (pub) => ok(await sb.rpc('admin_backup', pub ? { pub } : {})),
    account: async (b) => ok(await sb.functions.invoke('account', { body: b })),
    pass: async (password) => ok(await sb.auth.updateUser({ password })),
    bye: async () => {
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      try {
        localStorage.clear();
      } catch {}
      location.replace(HERE);
    },
    block: async (u, v) => ok(await sb.rpc('block_user', { u, v })),
    blocks: async () => ok(await sb.rpc('my_blocks')),
    myAi: async () => ok(await sb.rpc('my_ai')),
    askAi: async () => ok(await sb.rpc('ask_ai')),
    isAdmin: async () => ok(await sb.rpc('is_admin')),
    aiStats: async () => ok(await sb.rpc('admin_ai')),
    aiSet: async (on_, per_day_, budget_) => ok(await sb.rpc('admin_ai_set', { on_, per_day_, budget_ })),
    aiUser: async (u, on_) => ok(await sb.rpc('admin_ai_user', { u, on_ })),
    star: async (i, v) =>
      ok(
        v
          ? await sb.from('stars').insert({ message_id: i })
          : await sb.from('stars').delete().eq('message_id', i),
      ),
    stars: async () =>
      ok(await sb.from('stars').select('messages(*)').order('message_id', { ascending: false }).limit(100))
        .map((x) => x.messages)
        .filter(Boolean),
    hide: async (i) => ok(await sb.from('hidden').insert({ message_id: i })),
    online: async (u) => ok(await sb.rpc('is_online', { u })),
    redeem: async (c, n) => ok(await sb.rpc('redeem_invite', { c, n })),
    ttl: async (r, s) => ok(await sb.rpc('set_ttl', { r, s })),
    statuses: async () => ok(await sb.from('statuses').select('*,status_views(viewer)').order('id')),
    simg: (p) => url('status', p),
    say: async (m, b) => {
      if (b) {
        const p = me + '/' + crypto.randomUUID() + '.jpg';
        ok(await sb.storage.from('status').upload(p, b, { contentType: 'image/jpeg' }));
        m.image_path = p;
      }
      ok(await sb.from('statuses').insert(m));
    },
    unsay: async (i) => ok(await sb.from('statuses').delete().eq('id', i)),
    saw: async (i) => {
      const { error } = await sb.from('status_views').insert({ status_id: i });
      if (error && error.code !== '23505') throw error;
    },
    ringing: async () =>
      ok(
        await sb
          .from('calls')
          .select('*')
          .eq('state', 'ringing')
          .neq('caller', me)
          .gt('created_at', new Date(Date.now() - 45e3).toISOString())
          .order('created_at', { ascending: false })
          .limit(1),
      )[0],
    dial: async (room_id, video) => ok(await sb.from('calls').insert({ room_id, video }).select().single()),
    answer: async (c) => ok(await sb.rpc('answer_call', { c })),
    gStart: async (r, video_, s) => ok(await sb.rpc('group_call_start', { r, video_, s })),
    gJoin: async (c, s) => ok(await sb.rpc('group_call_join', { c, s })),
    gPull: async (c, s, after_) => ok(await sb.rpc('group_call_pull', { c, s, after_ })),
    gSig: async (c, to_, d) => ok(await sb.rpc('group_call_signal', { c, to_, d })),
    gLeave: async (c, s) => ok(await sb.rpc('group_call_leave', { c, s })),
    gLive: async (r) => ok(await sb.rpc('group_call_live', { r })),
    gRing: async () => ok(await sb.rpc('group_call_ringing')),
    report: async (t, info_) => ok(await sb.rpc('report_problem', { t, info_ })),
    reports: async () => ok(await sb.rpc('admin_reports')),
    reportDone: async (i, v) => ok(await sb.rpc('admin_report_done', { i, v })),
    hang: async (c) => ok(await sb.rpc('end_call', { c })),
    signal: async (call_id, data) => ok(await sb.from('call_signals').insert({ call_id, data })),
    pull: async (c, i) => {
      const [a, b] = await Promise.all([
        sb.from('calls').select('state').eq('id', c).maybeSingle(),
        sb.from('call_signals').select('*').eq('call_id', c).gt('id', i).order('id'),
      ]);
      return [ok(a)?.state || 'ended', ok(b)];
    },
    invite: async () => ok(await sb.rpc('create_invite')),
    groupInv: async (stop) => ok(await sb.rpc('group_invite', { stop })),
    name: async (name) => ok(await sb.from('profiles').update({ name }).eq('id', me)),
    photo: async (b) => {
      const p = me + '/' + crypto.randomUUID() + '.jpg';
      ok(await sb.storage.from('avatars').upload(p, b, { contentType: 'image/jpeg' }));
      ok(await sb.from('profiles').update({ avatar: p }).eq('id', me));
    },
    search: async (b) => ok(await sb.rpc('search_messages', b)),
    find: async (q) => ok(await sb.functions.invoke('find', { body: { q } })),
    relais: async () => ok(await sb.functions.invoke('relais', { body: {} })),
    question: async (q) => ok(await sb.functions.invoke('question', { body: { q, lang: ul } })),
    savePush: async (e, p, a) => ok(await sb.rpc('save_push', { e, p, a })),
    setLangs: async (ui, knows) => ok(await sb.rpc('set_langs', { ui, knows })),
    pushHide: async (hide) => ok(await sb.rpc('push_privacy', { hide })),
    dropPush: async (e) => ok(await sb.rpc('drop_push', { e })),
    beat: async (v) => ok(await sb.rpc('beat', { on_screen: v })),
    pushLog: async () => ok(await sb.rpc('my_push_log')),
    testPush: async () => ok(await sb.functions.invoke('push', { body: { action: 'test' } })),
    myKey: async () => ok(await sb.rpc('my_key')),
    setKey: async (kid_, pub_, box_) => ok(await sb.rpc('set_key', { kid_, pub_, box_ })),
    roomKeys: async (r) => ok(await sb.rpc('room_keys', { r })),
    mkPriv: async (o) => ok(await sb.rpc('create_private', { o })),
    mcpState: async () => ok(await sb.rpc('mcp_state')),
    mcpCode: async (redirect_, challenge_) => ok(await sb.rpc('mcp_code', { redirect_, challenge_ })),
    aiClose: async (v) => ok(await sb.rpc('ai_close', { v })),
    mcpStop: async () => ok(await sb.rpc('mcp_stop')),
    mcpRoom: async (r, v) => ok(await sb.rpc('mcp_room', { r, v })),
    mcpDone: async (r) => ok(await sb.rpc('mcp_draft_done', { r })),
    create: async (n, o, g) => ok(await sb.rpc('create_room', { room_name: n, others: o, grp: g })),
    read: async (r) => ok(await sb.rpc('mark_read', { r })),
    join: (r, cb) => {
      if (ch) sb.removeChannel(ch);
      ch = sb
        .channel('typing:' + r)
        .on('broadcast', { event: 't' }, (x) => cb(x.payload?.u))
        .subscribe();
    },
    typing: (u) => ch?.send({ type: 'broadcast', event: 't', payload: { u } }),
    listen: () => {
      const c = sb.channel('db');
      for (const table of [
        'messages',
        'reactions',
        'room_members',
        'rooms',
        'statuses',
        'polls',
        'poll_votes',
        'event_guests',
        'expenses',
        'keeps',
        'translations',
        'calls',
        'call_signals',
      ])
        c.on('postgres_changes', { event: '*', schema: 'public', table }, (p) => {
          if (table === 'statuses') return loadStat();
          if (table.startsWith('call')) {
            if (call) pull();
            else if (table === 'calls' && p.eventType === 'INSERT') incoming();
            if (table === 'calls') gLive(true);
            return;
          }
          if (table === 'messages' && p.eventType === 'DELETE') msgs = msgs.filter((m) => m.id !== p.old.id);
          soon();
        });
      c.subscribe((s) => {
        if (s === 'SUBSCRIBED') soon();
      });
    },
  };
}
