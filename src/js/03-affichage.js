// ---------- Affichage ----------
const PIN = 'M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v6',
  pins = () => {
    try {
      const p = JSON.parse(localStorage.pins || '[]');
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  };
function drawRooms() {
  const tu = rooms.reduce((a, r) => a + (r.muted || r.id === cur ? 0 : r.unread), 0);
  $('tn').hidden = !tu;
  $('tn').textContent = tu > 99 ? '99+' : tu;

  const pin = pins();
  rooms.sort(
    (a, b) =>
      pin.includes(b.id) - pin.includes(a.id) ||
      new Date(b.last?.created_at || b.created_at) - new Date(a.last?.created_at || a.created_at),
  );
  const L = rooms.filter((r) => !r.gone && !r.archived),
    A = rooms.filter((r) => r.archived && !r.gone);
  $('rooms').replaceChildren(
    ...L.map((r) => {
      const un = r.unread > 0 && r.id !== cur;
      return el(
        'button',
        { className: 'row' + (r.id === cur ? ' on' : '') + (un ? ' new' : ''), ...rowPress(r) },
        av(rn(r), r.is_group, !r.is_group && other(r)),
        el(
          'span',
          { className: 'x' },
          el('b', {}, pin.includes(r.id) && ico(PIN, 15), rn(r) + (r.muted ? ' 🔕' : '')),
          el(
            'small',
            {},
            mcp.drafts[r.id] && r.id !== cur
              ? '✎ Brouillon préparé par Claude'
              : (r.last && (r.is_group || r.last.sender === me) ? nm(r.last.sender) + ' : ' : '') +
                  sum(r.last),
          ),
        ),
        el(
          'span',
          { className: 'z' },
          r.last ? when(r.last.created_at) : '',
          un && el('span', { className: 'n' }, String(r.unread)),
        ),
      );
    }),
  );
  if (waN.n === undefined) waCompte();
  if (waN.n)
    $('rooms').prepend(
      el(
        'button',
        { className: 'arch', onclick: waUI },
        ico(ARC, 22),
        el('span', {}, 'Discussions WhatsApp'),
        String(waN.n),
      ),
    );
  if (A.length)
    $('rooms').prepend(
      el(
        'button',
        { className: 'arch', onclick: archUI },
        ico(ARC, 22),
        el('span', {}, 'Archivées'),
        String(A.length),
      ),
    );
  if (!L.length)
    $('rooms').append(
      el(
        'p',
        { style: 'padding:20px' },
        A.length
          ? 'Toutes vos conversations sont archivées.'
          : 'Aucune conversation. Touchez + en haut pour écrire à un proche déjà inscrit.',
      ),
    );
}
const linkOf = (s) => {
  const y = s.match(
    /https:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|live\/)|youtu\.be\/)([\w-]{11})[^\s<>"]*/,
  );
  if (y) return { k: 'yt', id: y[1], u: y[0] };
  const p = s.match(
    /https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{10,40})[^\s<>"]*/,
  );
  if (p) return { k: 'sp', t: p[1], id: p[2], u: p[0] };
  const g = s.match(
    /https:\/\/(?:maps\.app\.goo\.gl\/([\w-]{6,40})|(?:www\.|maps\.)?google\.[a-z.]{2,6}\/maps[\/?]|maps\.google\.[a-z.]{2,6}\/|maps\.apple\.com\/)[^\s<>"]*/,
  );
  return g ? { k: 'map', u: g[0], id: g[1] } : null;
};
// Sites reconnus à leur adresse seule : une carte nette, sans rien demander au site
const SITES = [
  [/^chat(gpt|\.openai)\.com$/, 'ChatGPT', 'IA', '#0d6b55', [[/^\/share\//, 'Conversation ChatGPT']]],
  [/^claude\.ai$/, 'Claude', 'IA', '#a34a2b', [[/^\/share\//, 'Conversation Claude']]],
  [
    /^(instagram\.com|instagr\.am)$/,
    'Instagram',
    'IG',
    '#a3246f',
    [
      [/\/reels?\//, 'Réel Instagram'],
      [/\/(p|tv)\//, 'Publication Instagram'],
      [/^\/stories\//, 'Story Instagram'],
      [/^\/[\w.]+\/?$/, 'Profil Instagram'],
    ],
  ],
  [/^(vm\.|vt\.)?tiktok\.com$/, 'TikTok', 'TT', '#24242b', [[/./, 'Vidéo TikTok']]],
  [/^(m\.)?facebook\.com$|^fb\.watch$/, 'Facebook', 'FB', '#1a56b0', []],
  [/^linkedin\.com$|^lnkd\.in$/, 'LinkedIn', 'in', '#0a5a9c', []],
  [/^(open\.)?spotify\.(com|link)$/, 'Spotify', '♪', '#17803d', []],
  [/^(youtube\.com|m\.youtube\.com|youtu\.be)$/, 'YouTube', '▶', '#b3141c', []],
];
const urlRe = /https?:\/\/[^\s<>"]+/g,
  urlNet = (u) => u.replace(/[)\].,;:!?»”’']+$/, '');
function siteOf(u) {
  try {
    const x = new URL(u),
      h = x.hostname.replace(/^www\./, ''),
      s = SITES.find((q) => q[0].test(h));
    return s && { u, n: s[1], i: s[2], c: s[3], t: s[4].find((q) => q[0].test(x.pathname))?.[1] || s[1] };
  } catch {
    return null;
  }
}
const siteCard = (s) =>
  el(
    'a',
    {
      className: 'lk sit',
      href: s.u,
      target: '_blank',
      rel: 'noopener noreferrer',
      onclick: (e) => e.stopPropagation(),
    },
    el('span', { className: 'ini', style: 'background:' + s.c, ariaHidden: 'true' }, brut(s.i)),
    el(
      'span',
      {},
      el('b', {}, s.t),
      el(
        'small',
        {},
        brut(
          s.u
            .replace(/^https?:\/\/(www\.)?/, '')
            .split(/[?#]/)[0]
            .slice(0, 60),
        ),
      ),
    ),
  );
const SPT = {
  track: 'Titre',
  album: 'Album',
  playlist: 'Playlist',
  episode: 'Épisode',
  show: 'Podcast',
  artist: 'Artiste',
};
function player(l) {
  const V = $('mv'),
    bye = () => {
      V.hidden = true;
      V.replaceChildren();
    },
    yt = l.k === 'yt',
    f = el('iframe', {
      src: yt
        ? `https://www.youtube-nocookie.com/embed/${l.id}?autoplay=1&playsinline=1&rel=0`
        : `https://open.spotify.com/embed/${l.t}/${l.id}`,
      allow: 'autoplay; encrypted-media; fullscreen; picture-in-picture',
      allowFullscreen: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      title: yt ? 'Vidéo YouTube' : 'Lecteur Spotify',
      style: yt ? 'aspect-ratio:16/9' : 'height:352px',
    });
  V.replaceChildren(
    el(
      'nav',
      {},
      el('button', { className: 'ic', ariaLabel: 'Fermer', onclick: bye }, ico('M6 6l12 12M18 6L6 18')),
      el(
        'a',
        { href: l.u, target: '_blank', rel: 'noopener noreferrer' },
        yt ? 'Ouvrir YouTube' : 'Ouvrir Spotify',
      ),
    ),
    el(
      'div',
      {
        className: 'bd',
        style: 'padding:0 12px 30px',
        onclick: (e) => {
          if (e.target === e.currentTarget) bye();
        },
      },
      f,
    ),
  );
  V.hidden = false;
}
// Lien de carte : lieu ou trajet lu dans l'adresse elle-même
function mapInfo(u) {
  let x;
  try {
    x = new URL(u);
  } catch {
    return {};
  }
  const q = x.searchParams,
    d = (t) => {
      try {
        t = decodeURIComponent(t.replace(/\+/g, ' '));
      } catch {}
      return t.trim().slice(0, 120);
    },
    co = (t) => /^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(t || ''),
    o = {},
    P = x.pathname.split('/').filter(Boolean),
    k = P.indexOf('dir');
  const at =
    u.match(/!3d(-?[\d.]+)!4d(-?[\d.]+)/) ||
    [q.get('query'), q.get('q'), q.get('ll')].filter(co).map((t) => [0, ...t.split(',')])[0] ||
    u.match(/@(-?[\d.]+),(-?[\d.]+)/);
  if (q.has('destination') || q.has('daddr')) {
    o.dir = 1;
    o.to = q.get('destination') || q.get('daddr');
    o.from = q.get('origin') || q.get('saddr');
    o.mode = q.get('travelmode');
  } else if (k >= 0 && P.length > k + 1) {
    const l = P.slice(k + 1)
      .filter((t) => !/^(@|data=|am=)/.test(t))
      .map(d);
    o.dir = 1;
    o.to = l.at(-1);
    o.from = l.length > 1 ? l[0] : '';
    o.via = Math.max(0, l.length - 2);
    const m = u.match(/!3e(\d)/);
    o.mode = m && ['driving', 'bicycling', 'walking', 'transit'][m[1]];
  } else {
    const p = P.indexOf('place');
    o.name =
      p >= 0 && P[p + 1] && !/^@/.test(P[p + 1])
        ? d(P[p + 1])
        : q.get('query') || q.get('q') || q.get('address') || '';
    if (at && Math.abs(at[1]) <= 85 && Math.abs(at[2]) <= 180) {
      o.lat = +at[1];
      o.lon = +at[2];
    }
  }
  for (const k of ['to', 'from', 'name']) if (co(o[k])) o[k] = k === 'name' ? '' : 'Point sur la carte';
  return o;
}
const mapM = {},
  MODE = {
    driving: '🚗 En voiture',
    transit: '🚆 En transports',
    walking: '🚶 À pied',
    bicycling: '🚲 À vélo',
  };
// Fond OpenStreetMap centré sur le point
function mapPic(a, o) {
  const z = 15,
    n = 2 ** z,
    x = ((o + 180) / 360) * n,
    y = ((1 - Math.asinh(Math.tan((a * Math.PI) / 180)) / Math.PI) / 2) * n,
    X = Math.floor(x),
    Y = Math.floor(y),
    b = el('div', { className: 'mp' });
  for (let i = -1; i < 2; i++)
    for (let j = -1; j < 2; j++)
      b.append(
        el('img', {
          alt: '',
          loading: 'lazy',
          src: `https://tile.openstreetmap.org/${z}/${X + i}/${Y + j}.png`,
          style: `left:calc(50% + ${Math.round((X + i - x) * 256)}px);top:calc(50% + ${Math.round((Y + j - y) * 256)}px)`,
        }),
      );
  b.append(el('span', { className: 'pn' }, '📍'), el('small', {}, '© OpenStreetMap'));
  return b;
}
function mapCard(l) {
  const c = el('a', {
      className: 'lk',
      style: 'text-decoration:none',
      href: l.u,
      target: '_blank',
      rel: 'noopener noreferrer',
      onclick: (e) => e.stopPropagation(),
    }),
    ap = /apple\.com/.test(l.u),
    draw = (o) => {
      const pic = o.lat !== undefined && mapPic(o.lat, o.lon),
        tx = el(
          'span',
          { style: 'min-width:0' },
          el(
            'b',
            {},
            o.dir ? o.to || 'Itinéraire' : o.name || (pic ? 'Voir sur la carte' : 'Lieu ou itinéraire'),
          ),
          o.dir &&
            el(
              'small',
              {},
              (o.from ? 'Depuis ' + o.from : 'Depuis votre position') +
                (o.via ? ' · ' + o.via + (o.via > 1 ? ' étapes' : ' étape') : ''),
            ),
          el('small', {}, (MODE[o.mode] ? MODE[o.mode] + ' · ' : '') + (ap ? 'Plans' : 'Google Maps')),
        );
      c.replaceChildren(
        ...(pic
          ? [pic, el('div', { style: 'padding:9px 13px 11px' }, tx)]
          : [
              el(
                'div',
                { className: 'sp' },
                el(
                  'span',
                  { className: 'pb' },
                  ico(o.dir ? 'M5 19c0-8 14-6 14-14M15 5h4v4M5 21a2 2 0 100-4 2 2 0 000 4' : I.lo, 24),
                ),
                tx,
              ),
            ]),
      );
    };
  if (!l.id) draw(mapInfo(l.u));
  else {
    const k = 'mp:' + l.id;
    let u = mapM[k];
    if (!u)
      try {
        u = localStorage[k];
      } catch {}
    if (typeof u === 'string') draw(mapInfo(u));
    else {
      draw({});
      (
        u ||
        (mapM[k] = (async () => {
          try {
            const d = await api.map?.(l.id);
            if (!d?.url) throw 0;
            try {
              localStorage[k] = d.url;
            } catch {}
            return (mapM[k] = d.url);
          } catch {
            setTimeout(() => delete mapM[k], 6e4);
            return null;
          }
        })())
      ).then((x) => {
        if (x) draw(mapInfo(x));
      });
    }
  }
  return c;
}
// Titre et image d'un lien, demandés à Spotify ou YouTube par le téléphone, puis gardés
const lkM = {};
function lkInfo(l, f) {
  const k = 'lk:' + (l.t || 'yt') + l.id;
  let d = lkM[k];
  if (!d)
    try {
      d = JSON.parse(localStorage[k]);
    } catch {}
  if (d && !d.then) {
    lkM[k] = d;
    return f(d);
  }
  (
    d ||
    (lkM[k] = (async () => {
      try {
        const u =
            l.k === 'yt'
              ? 'https://www.youtube.com/oembed?format=json&url=' +
                encodeURIComponent('https://www.youtube.com/watch?v=' + l.id)
              : 'https://open.spotify.com/oembed?url=' +
                encodeURIComponent(`https://open.spotify.com/${l.t}/${l.id}`),
          q = await fetch(u, { referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) });
        if (!q.ok) throw 0;
        const j = await q.json(),
          o = {
            t: String(j.title || '').slice(0, 160),
            a: l.k === 'yt' ? String(j.author_name || '').slice(0, 80) : '',
            i: /^https:\/\/[\w.-]+\.(spotifycdn\.com|scdn\.co)\//.test(j.thumbnail_url)
              ? j.thumbnail_url
              : '',
          };
        if (!o.t) throw 0;
        try {
          localStorage[k] = JSON.stringify(o);
        } catch {}
        return (lkM[k] = o);
      } catch {
        setTimeout(() => delete lkM[k], 6e4);
        return null;
      }
    })())
  ).then(f);
}
function linkCard(l) {
  if (l.k === 'map') return mapCard(l);
  const go = (e) => {
    e.stopPropagation();
    player(l);
  };
  const yt = l.k === 'yt',
    b = el('b', {}, yt ? 'Vidéo YouTube' : SPT[l.t] + ' Spotify'),
    sm = el('small', {}, yt ? 'YouTube' : SPT[l.t] + ' · Spotify'),
    im = el('img', { alt: '', referrerPolicy: 'no-referrer' }),
    set = (d) => {
      if (!d) return;
      b.textContent = d.t;
      if (d.a) sm.textContent = d.a + ' · YouTube';
      if (!yt && d.i) {
        im.src = d.i;
        im.hidden = false;
      }
    };
  if (yt) im.src = `https://i.ytimg.com/vi/${l.id}/hqdefault.jpg`;
  else im.hidden = true;
  lkInfo(l, set);
  return yt
    ? el(
        'button',
        { className: 'lk', onclick: go },
        el('div', { className: 'th' }, im, el('span', { className: 'pb' }, ico('M9 6l9 6-9 6z', 26))),
        el('div', {}, b, sm),
      )
    : el(
        'a',
        {
          className: 'lk so',
          href: `https://open.spotify.com/${l.t}/${l.id}`,
          target: '_blank',
          rel: 'noopener noreferrer',
          onclick: (e) => e.stopPropagation(),
        },
        el(
          'div',
          { className: 'th' },
          ico(
            'M9 18V6l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0M19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0',
            46,
          ),
          im,
        ),
        el('div', {}, b, sm),
      );
}
function shareUI(t) {
  show(
    el('h2', {}, 'Envoyer à'),
    el('p', { className: 'rs', style: 'color:var(--dim)' }, t.slice(0, 200)),
    ...rooms
      .filter((r) => !r.gone)
      .map((r) =>
        el(
          'button',
          {
            className: 'ln',
            onclick: async () => {
              close();
              await open(r.id);
              $('txt').value = t;
              size();
              $('txt').focus();
            },
          },
          av(rn(r), r.is_group, !r.is_group && other(r)),
          rn(r),
        ),
      ),
  );
}
function rich(s, plain) {
  const lk = !plain && linkOf(s);
  if (lk) {
    const rest = s.replace(lk.u, '').trim();
    return el('div', {}, rest ? rich(rest) : '', linkCard(lk));
  }
  const st = !plain && siteOf(urlNet(s.match(/https:\/\/[^\s<>"]+/)?.[0] || ''));
  if (st) {
    const rest = s.replace(st.u, '').trim();
    return el('div', {}, rest ? rich(rest) : '', siteCard(st));
  }
  const p = el('p', { className: 'sx', dir: 'auto' });
  let i = 0;
  for (const m of s.matchAll(/https:\/\/[^\s<>"]+/g)) {
    p.append(
      s.slice(i, m.index),
      el(
        'a',
        { href: m[0], target: '_blank', rel: 'noopener noreferrer', onclick: (e) => e.stopPropagation() },
        m[0].length > 60 ? m[0].replace(/^https:\/\/(www\.)?/, '').slice(0, 42) + '…' : m[0],
      ),
    );
    i = m.index + m[0].length;
  }
  p.append(s.slice(i));
  return p;
}
// Sondages
const TICK = 'M5 12.500l4.500 4.500L19 7.500';
function pollView(m) {
  const p = m.polls,
    V = m.poll_votes || [],
    mine = V.filter((v) => v.user_id === me).map((v) => v.choice),
    G = p.event_guests || [],
    n = new Set(V.map((v) => v.user_id)).size + G.length;
  const E = p.starts_at && new Date(p.starts_at);
  return el(
    'div',
    { className: 'pq' },
    E
      ? el(
          'div',
          { className: 'evh' },
          el(
            'div',
            { className: 'dy' },
            el('small', {}, E.toLocaleDateString(LOC, { month: 'short' })),
            el('b', {}, String(E.getDate())),
          ),
          el(
            'span',
            {},
            el('b', {}, brut(p.question)),
            el('small', {}, evWhen(E)),
            p.place && el('small', {}, brut(p.place)),
          ),
        )
      : el('b', {}, brut(p.question)),
    !E && el('small', {}, p.multi ? 'Plusieurs réponses possibles' : 'Une seule réponse'),
    ...p.options.map((o, i) => {
      const c = V.filter((v) => v.choice === i).length + G.filter((g) => g.choice === i).length,
        y = mine.includes(i);
      return el(
        'button',
        {
          className: 'po',
          ariaPressed: String(y),
          onclick: async (e) => {
            e.stopPropagation();
            const next = y ? mine.filter((x) => x !== i) : p.multi ? [...mine, i] : [i];
            m.poll_votes = [
              ...V.filter((v) => v.user_id !== me),
              ...next.map((choice) => ({ user_id: me, choice })),
            ];
            drawMsgs();
            try {
              await api.vote(m.id, next);
            } catch (x) {
              oops(x);
            }
            loadMsgs();
          },
        },
        el('i', { style: 'width:' + (n ? (c / n) * 100 : 0) + '%' }),
        el(
          'span',
          { className: 'ck2' + (p.multi ? ' sq' : '') + (y ? ' on' : ''), style: 'flex:none' },
          y && ico(TICK, 15),
        ),
        el('span', {}, String(o)),
        c > 0 && el('em', {}, String(c)),
      );
    }),
    n
      ? el(
          'button',
          {
            className: 'tb',
            onclick: (e) => {
              e.stopPropagation();
              show(
                el('h2', {}, 'Votes'),
                el('p', { style: 'margin:0' }, p.question),
                ...p.options.flatMap((o, i) => {
                  const w = V.filter((v) => v.choice === i),
                    x = G.filter((g) => g.choice === i);
                  return [
                    el(
                      'div',
                      { className: 'sec', style: 'margin:4px 0 0' },
                      o + ' · ' + (w.length + x.length),
                    ),
                    ...w.map((v) =>
                      el(
                        'div',
                        { className: 'ln', style: 'min-height:48px' },
                        av(people[v.user_id] || '?', false, v.user_id),
                        nm(v.user_id),
                      ),
                    ),
                    ...x.map((g) => guestLine(g, m)),
                  ];
                }),
              );
            },
          },
          n +
            (E ? (n > 1 ? ' réponses' : ' réponse') : n > 1 ? ' votants' : ' votant') +
            (E ? ' · voir qui vient' : ' · voir les votes'),
        )
      : el('small', {}, E ? 'Aucune réponse pour le moment' : 'Aucun vote pour le moment'),
    E &&
      el(
        'button',
        {
          className: 'tb vt',
          onclick: (e) => {
            e.stopPropagation();
            show(
              el('h2', {}, 'Ajouter à l’agenda'),
              evCard({ title: p.question, place: p.place, start: locISO(E) }),
              el('small', {}, 'Un rappel est prévu une heure avant.'),
            );
          },
        },
        ico(I.ca, 18),
        'Agenda',
      ),
    E &&
      m.sender === me &&
      api.eventLink &&
      E > Date.now() - 864e5 &&
      el(
        'button',
        {
          className: 'tb vt',
          onclick: (e) => {
            e.stopPropagation();
            eventLinkUI(m);
          },
        },
        ico('M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1', 18),
        'Inviter par lien',
      ),
  );
}
// Invité par lien : un prénom, sans compte. La personne qui invite peut le retirer.
const guestLine = (g, m) =>
  el(
    'div',
    { className: 'ln', style: 'min-height:48px' },
    av(g.name),
    el('span', { style: 'flex:1' }, brut(g.name), el('small', { style: 'display:block' }, 'invité par lien')),
    m.sender === me &&
      el(
        'button',
        {
          className: 'ic',
          ariaLabel: 'Retirer cet invité',
          onclick: async (e) => {
            const l = e.currentTarget.parentNode;
            try {
              await api.guestDrop(g.id);
              l.remove();
              loadMsgs();
            } catch (x) {
              oops(x);
            }
          },
        },
        ico('M6 6l12 12M18 6L6 18', 18),
      ),
  );
async function eventLinkUI(m) {
  let t;
  try {
    t = await api.eventLink(m.id);
  } catch (e) {
    return oops(e);
  }
  const url = HERE + 'e/#' + t,
    text =
      m.polls.question +
      '\n' +
      evWhen(new Date(m.polls.starts_at)) +
      '\n' +
      T('Répondez ici, sans compte :') +
      ' ' +
      url;
  show(
    el('h2', {}, 'Inviter par lien'),
    el(
      'p',
      { style: 'margin:0' },
      'Envoyez ce lien à qui vous voulez, par WhatsApp ou SMS. La personne donne son prénom et répond, sans compte ni installation.',
    ),
    el(
      'small',
      {},
      'Elle voit le titre, l’heure, le lieu et votre prénom, jamais la conversation. Le lien s’arrête le lendemain.',
    ),
    navigator.share &&
      el(
        'button',
        {
          className: 'go',
          onclick: () =>
            navigator
              .share({ text })
              .then(close)
              .catch(() => {}),
        },
        'Envoyer le lien',
      ),
    el(
      'button',
      {
        className: navigator.share ? 'alt' : 'go',
        onclick: () =>
          navigator.clipboard
            .writeText(text)
            .then(() => toast('Copié'))
            .catch(() => toast('Copie impossible')),
      },
      'Copier',
    ),
    el(
      'button',
      {
        className: 'alt err',
        onclick: async () => {
          try {
            await api.eventLink(m.id, true);
            close();
            toast('Lien désactivé');
          } catch (e) {
            oops(e);
          }
        },
      },
      'Désactiver le lien',
    ),
  );
}
const evWhen = (E) =>
    E.toLocaleString(LOC, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    }),
  locISO = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
function eventUI() {
  const room = cur,
    d = new Date(Date.now() + 864e5),
    q = el('input', { maxLength: 120, placeholder: 'Raclette en famille', ariaLabel: 'Titre' }),
    D = el('input', { type: 'date', value: locISO(d).slice(0, 10), ariaLabel: 'Jour' }),
    H = el('input', { type: 'time', value: '19:00', ariaLabel: 'Heure' }),
    P = el('input', { maxLength: 200, placeholder: 'Facultatif', ariaLabel: 'Lieu' });
  show(
    el('h2', {}, 'Nouvel événement'),
    el('label', {}, 'Titre', q),
    el(
      'div',
      { className: 'flex' },
      el('label', { style: 'flex:1;min-width:0' }, 'Jour', D),
      el('label', { style: 'flex:1;min-width:0' }, 'Heure', H),
    ),
    el('label', {}, 'Lieu', P),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          const E = new Date(D.value + 'T' + H.value);
          if (!q.value.trim()) return toast('Donnez un titre.');
          if (isNaN(E)) return toast('Choisissez un jour et une heure.');
          if (E < Date.now()) return toast('Cette date est déjà passée.');
          e.target.disabled = true;
          try {
            await api.event(
              room,
              q.value.trim(),
              E.toISOString(),
              P.value.trim(),
              E.toLocaleString(LOC, {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              }),
            );
            close();
            await loadMsgs(true);
            loadRooms();
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Envoyer l’événement',
    ),
    el('small', {}, 'Chacun répond : je viens, peut-être ou je ne viens pas.'),
  );
  q.focus();
}
