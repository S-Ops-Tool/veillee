// ---------- Démo ----------
function fake() {
  const at = (m) => new Date(Date.now() - m * 6e4).toISOString();
  let id = 20;
  const P = { me: 'Moi', a: 'Camille', b: 'Louis', c: 'Mamie Jo', k: 'Claude (IA)' };
  ai = 'k';
  bots = new Set(['k']);
  const R = [
    {
      id: 'g',
      name: 'Noël en famille',
      is_group: true,
      created_at: at(900),
      reads: { me: at(93), a: at(1), b: at(1), c: at(1), k: at(1) },
    },
    { id: 'd', is_group: false, created_at: at(800), reads: { me: at(1), b: at(1) } },
  ];
  const M = [
    { id: 1, room_id: 'g', sender: 'c', body: 'Qui apporte le fromage jeudi ?', created_at: at(95) },
    {
      id: 2,
      room_id: 'g',
      sender: 'b',
      body: 'Moi ! D’ailleurs, ça vient d’où la raclette ?',
      created_at: at(90),
    },
    {
      id: 3,
      room_id: 'g',
      sender: 'a',
      wiki: SAMPLE[1],
      created_at: at(88),
      reactions: [
        { user_id: 'c', emoji: '❤️' },
        { user_id: 'b', emoji: '❤️' },
      ],
    },
    { id: 4, room_id: 'g', sender: 'a', body: 'Voilà, débat clos 😄', created_at: at(20) },
    { id: 5, room_id: 'd', sender: 'b', body: 'Tu as vu les photos d’aurores ?', created_at: at(300) },
  ];
  const BL = [],
    AS = {
      enabled: true,
      per_day: 30,
      budget: 5,
      month: 0.0412,
      total: 0.0412,
      users: [
        { id: 'a', name: 'Camille', enabled: true, n: 64, today: 5, month: 0.0281, last: at(20) },
        { id: 'b', name: 'Louis', enabled: true, n: 31, today: 0, month: 0.0131, last: at(2000) },
        { id: 'c', name: 'Mamie Jo', enabled: false, n: 0, today: 0, month: 0, last: null },
      ],
    };
  const ST = [
    { id: 11, user_id: 'a', body: 'Le sapin est prêt 🎄', tint: 3, created_at: at(200), status_views: [] },
    {
      id: 12,
      user_id: 'c',
      body: 'Bûche au chocolat ou aux marrons ?',
      tint: 1,
      created_at: at(60),
      status_views: [],
    },
  ];
  const K = [];
  const N = ['Bien vu !', 'Je ne savais pas.', 'Merci, je lis ça ce soir.'];
  return {
    people: async () => P,
    rooms: async () =>
      R.map((r) => {
        const l = M.filter((m) => m.room_id === r.id);
        return {
          ...r,
          reads: { ...r.reads },
          last: l.at(-1),
          unread: l.filter((m) => m.sender !== 'me' && m.created_at > r.reads.me).length,
        };
      }),
    msgs: async (r) => M.filter((m) => m.room_id === r),
    edit: async (i, t) => {
      Object.assign(
        M.find((m) => m.id === i),
        { body: t, edited_at: at(0) },
      );
    },
    put: async (r, b) => URL.createObjectURL(b),
    file: async (p) => p,
    mute: async (r, v) => {
      R.find((x) => x.id === r).muted = v;
    },
    rename: async (r, t) => {
      R.find((x) => x.id === r).name = t;
    },
    addm: async (r, i) => i.forEach((u) => (R.find((x) => x.id === r).reads[u] = at(0))),
    leave: async (r) => {
      R.splice(
        R.findIndex((x) => x.id === r),
        1,
      );
    },
    tool: async (b) => {
      await new Promise((r) => setTimeout(r, 400));
      return b.kind === 'dates'
        ? {
            events: [
              { title: 'Raclette en famille', start: '2026-12-24T19:00', end: null, place: 'Chez Mamie Jo' },
            ],
          }
        : {
            text: {
              summary:
                '• Mamie Jo demande qui apporte le fromage jeudi.\n• Louis s’en charge.\n• Camille rappelle l’origine valaisanne de la raclette.',
              translate: 'Chi porta il formaggio giovedì?',
              photo: 'Exemple : une photo de sapin décoré.',
              write: 'Bonjour à tous, je m’occupe du vin !',
            }[b.kind],
          };
    },
    noai: async (r) => {
      delete R.find((x) => x.id === r).reads.k;
    },
    archive: async (r, v) => {
      R.find((x) => x.id === r).archived = v;
    },
    clear: async (r) => {
      for (let i = M.length; i--;) if (M[i].room_id === r) M.splice(i, 1);
      R.find((x) => x.id === r).gone = true;
    },
    poll: async (r, q, options, multi) => {
      M.push({
        id: ++id,
        room_id: r,
        sender: 'me',
        body: '📊 ' + q,
        polls: { question: q, options, multi },
        poll_votes: [
          { user_id: 'a', choice: 0 },
          { user_id: 'c', choice: 1 },
        ],
        created_at: at(0),
      });
    },
    addExp: async (r, x) => {
      const i = ++id;
      M.push({
        id: i,
        room_id: r,
        sender: 'me',
        body: '💶 ' + x.title,
        image_path: x.image,
        created_at: at(0),
        expenses: {
          message_id: i,
          room_id: r,
          title: x.title,
          amount: x.amount,
          currency: x.cur,
          payer: x.payer,
          split: x.split,
          spent_on: x.day || '2026-12-22',
          refund: !!x.refund,
        },
      });
    },
    expenses: async (r) =>
      M.filter((m) => m.room_id === r && m.expenses)
        .map((m) => m.expenses)
        .reverse(),
    mkList: async (r, question, options) => {
      M.push({
        id: ++id,
        room_id: r,
        sender: 'me',
        body: '☑️ ' + question,
        polls: { question, options, kind: 'list' },
        poll_votes: [{ user_id: 'a', choice: 0 }],
        created_at: at(0),
      });
    },
    tick: async (i, c, d) => {
      const m = M.find((x) => x.id === i);
      m.poll_votes = m.poll_votes.filter((v) => v.choice !== c);
      if (d) m.poll_votes.push({ user_id: 'me', choice: c });
    },
    addItem: async (i, t) => {
      M.find((x) => x.id === i).polls.options.push(t);
    },
    mkDraw: async (r, question, w) => {
      M.push({
        id: ++id,
        room_id: r,
        sender: 'me',
        body: '🎁 ' + question,
        polls: { question, options: w.map((u) => people[u]), kind: 'draw' },
        created_at: at(0),
      });
    },
    myDraw: async () => 'c',
    keep: async (i, v) => {
      M.find((m) => m.id === i).keeps = v ? { kept_by: 'me' } : null;
    },
    album: async (r) => M.filter((m) => m.keeps && (!r || m.room_id === r)),
    map: async () => ({
      url: 'https://www.google.com/maps/dir/Bellinzona/Lugano/Milano/@45.8,9,9z/data=!3m1!4b1!4m2!4m1!3e0',
    }),
    roomLang: async (r, l) => {
      (R.find((x) => x.id === r).langs ??= {}).me = l;
    },
    outils: async (b) => {
      await new Promise((r) => setTimeout(r, 300));
      if (b.action === 'scan')
        return { title: 'Migros', amount: 84.55, currency: 'CHF', date: '2026-12-20', sure: true };
      b.ids.forEach((i) => {
        const m = M.find((x) => x.id === i);
        (m.translations ??= []).push({ lang: 'it', text: 'Traduzione di: ' + m.body });
      });
      return { n: b.ids.length };
    },
    event: async (r, q, a, place) => {
      M.push({
        id: ++id,
        room_id: r,
        sender: 'me',
        body: '📅 ' + q,
        polls: {
          question: q,
          options: ['Je viens', 'Peut-être', 'Je ne viens pas'],
          multi: false,
          starts_at: a,
          place,
        },
        poll_votes: [{ user_id: 'a', choice: 0 }],
        created_at: at(0),
      });
    },
    eventLink: async (m, stop) => (stop ? null : 'a'.repeat(32)),
    guestDrop: async (g) => {
      for (const m of M)
        if (m.polls?.event_guests) m.polls.event_guests = m.polls.event_guests.filter((x) => x.id !== g);
    },
    vote: async (i, c) => {
      const m = M.find((x) => x.id === i);
      m.poll_votes = [
        ...m.poll_votes.filter((v) => v.user_id !== 'me'),
        ...c.map((choice) => ({ user_id: 'me', choice })),
      ];
    },
    calls: async () => [
      { room_id: 'd', sender: 'b', body: '📹 Appel vidéo · 4:12', created_at: at(70) },
      { room_id: 'd', sender: 'b', body: '📞 Appel audio manqué', created_at: at(400) },
      { room_id: 'd', sender: 'me', body: '📞 Appel audio · 0:48', created_at: at(1600) },
    ],
    say2: async (i, t) => {
      M.find((m) => m.id === i).transcript = t;
    },
    backup: async (p) => {
      if (p) window.BK = p;
      return { key: !!window.BK, at: null };
    },
    account: async (b) => (b.action === 'reset' ? { token: 'demo', name: 'Louis' } : { ok: true }),
    pass: async () => {},
    bye: async () => location.reload(),
    isAdmin: async () => true,
    blocks: async () => BL,
    block: async (u, v) => {
      v ? BL.push(u) : BL.splice(BL.indexOf(u), 1);
    },
    aiStats: async () => AS,
    aiSet: async (a, b, c) => {
      Object.assign(AS, { enabled: a, per_day: b, budget: c });
    },
    aiUser: async (u, v) => {
      AS.users.find((x) => x.id === u).enabled = v;
    },
    star: async (i, v) => {
      M.find((m) => m.id === i).star = v;
    },
    stars: async () => M.filter((m) => m.star),
    hide: async (i) => {
      M.splice(
        M.findIndex((x) => x.id === i),
        1,
      );
    },
    online: async () => true,
    invite: async () => 'demo123456',
    groupInv: async (stop) =>
      stop ? null : { code: 'demo12345678', uses: 2, max: 30, until: Date.now() + 12096e5 },
    ttl: async (r, s) => {
      R.find((x) => x.id === r).ttl = s;
    },
    statuses: async () => ST,
    simg: async (p) => p,
    say: async (m, b) => {
      ST.push({
        id: ++id,
        user_id: 'me',
        created_at: at(0),
        tint: 0,
        status_views: [],
        ...m,
        image_path: b ? URL.createObjectURL(b) : null,
      });
    },
    unsay: async (i) => {
      ST.splice(
        ST.findIndex((x) => x.id === i),
        1,
      );
    },
    saw: async (i) => {
      ST.find((x) => x.id === i).status_views = [{ viewer: 'me' }];
    },
    name: async (n) => {
      P.me = n;
    },
    photo: async (b) => {
      pics.me = URL.createObjectURL(b);
    },
    search: async (b) => {
      const t = b.terms.map(flat);
      return M.filter(
        (m) =>
          (!b.who || m.sender === b.who) &&
          (!b.kind ||
            (b.kind === 'photo'
              ? m.image_path
              : b.kind === 'wiki'
                ? m.wiki
                : b.kind === 'poll'
                  ? m.polls
                  : false)) &&
          (!t.length ||
            (b.every_term
              ? t.every((x) => flat(m.body).includes(x))
              : t.some((x) => flat(m.body).includes(x)))),
      ).reverse();
    },
    find: async (q) => {
      await new Promise((r) => setTimeout(r, 500));
      return /semaine/.test(q)
        ? { terms: [], from: null, kind: 'photo', since: '2026-12-21', until: null }
        : {
            terms: ['fromage', 'raclette'],
            from: /Louis/.test(q) ? 'Louis' : null,
            kind: null,
            since: null,
            until: null,
          };
    },
    send: async (r, m) => {
      M.push({
        id: ++id,
        room_id: r,
        sender: 'me',
        created_at: at(0),
        ...m,
        quote: M.find((x) => x.id === m.reply_to),
      });
      const x = R.find((q) => q.id === r),
        u = Object.keys(x.reads).find((i) => i !== 'me');
      setTimeout(() => {
        if (cur === r) typed(u);
      }, 700);
      setTimeout(() => {
        for (const i in x.reads) if (i !== 'me') x.reads[i] = at(0);
        if (!x.private) M.push({ id: ++id, room_id: r, sender: u, body: N[id % 3], created_at: at(0) });
        $('typing').textContent = '';
        refresh();
      }, 2200);
    },
    del: async (m) => {
      M.splice(
        M.findIndex((x) => x.id === m.id),
        1,
      );
    },
    react: async (i, e) => {
      const m = M.find((x) => x.id === i);
      m.reactions = (m.reactions || []).filter((x) => x.user_id !== 'me');
      if (e) m.reactions.push({ user_id: 'me', emoji: e });
    },
    upload: async (r, b) => URL.createObjectURL(b),
    img: async (p) => p,
    myKey: async () => K.filter((k) => k.u === 'me').at(-1) || null,
    setKey: async (kid, pub, box) => {
      K.push({ u: 'me', kid, pub, box });
    },
    roomKeys: async () => K,
    mkPriv: async (u) => {
      const e = R.find((r) => r.private && r.reads[u]);
      if (e) return e.id;
      if (!K.some((k) => k.u === u)) K.push({ u, ...(await pvNewKey()) });
      const i = 'p' + ++id;
      R.push({
        id: i,
        is_group: false,
        private: true,
        created_at: at(0),
        reads: { me: at(0), [u]: at(0) },
      });
      M.push({ id: ++id, room_id: i, sender: 'me', body: 'e0:new', created_at: at(0) });
      return i;
    },
    create: async (n, o, g) => {
      const e = !g && R.find((r) => !r.is_group && !r.private && r.reads[o[0]]);
      if (e) return e.id;
      const i = 'r' + ++id;
      R.push({
        id: i,
        name: n || 'Groupe',
        is_group: g,
        created_at: at(0),
        reads: Object.fromEntries([...o, 'me'].map((u) => [u, at(0)])),
      });
      return i;
    },
    read: async (r) => {
      R.find((x) => x.id === r).reads.me = at(0);
    },
    join() {},
    typing() {},
    listen() {},
  };
}
