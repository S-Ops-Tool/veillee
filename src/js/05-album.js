// ---------- Album ----------
// Page en images : photos, pochettes, vidéos, fiches et textes gardés
const AK = [
  ['', 'Tout'],
  ['photo', 'Photos'],
  ['music', 'Musique'],
  ['wiki', 'Wikipédia'],
  ['text', 'Textes'],
];
const unalbum = () => {
  $('abm').hidden = true;
  $('abm').replaceChildren();
};
async function albumUI(room) {
  let L;
  try {
    L = await api.album(room);
  } catch (e) {
    return oops(e);
  }
  const V = $('abm'),
    q = room && rooms.find((x) => x.id === room);
  let f = '';
  const kd = (m) => {
      const l = linkOf(m.body || '');
      return m.image_path || /^(image|video)$/.test(kind(m))
        ? 'photo'
        : l && l.k !== 'map'
          ? 'music'
          : m.wiki
            ? 'wiki'
            : 'text';
    },
    lab = (m) =>
      nm(m.sender) +
      ' · ' +
      new Date(m.created_at).toLocaleDateString(LOC, { day: 'numeric', month: 'short' }),
    go = (m) => {
      unalbum();
      jump(m.room_id, m.id);
    };
  const tile = (m) => {
    const l = linkOf(m.body || ''),
      k = kd(m);
    let pic,
      t = '',
      act = () => go(m),
      sub = '',
      href = '';
    if (m.image_path) {
      pic = el('img', { alt: 'Photo de ' + nm(m.sender) });
      api
        .img(m.image_path)
        .then((u) => {
          if (u) {
            pic.src = u;
            act = () => media(u, 'image');
          }
        })
        .catch(() => {});
      t = m.body || '';
    } else if (k === 'photo') {
      pic = el(
        kind(m) === 'video' ? 'video' : 'img',
        kind(m) === 'video' ? { muted: true, playsInline: true, preload: 'metadata' } : { alt: 'Photo' },
      );
      api
        .file(m.file_path)
        .then((u) => {
          if (u) {
            pic.src = u + (kind(m) === 'video' ? '#t=0.1' : '');
            act = () => media(u, kind(m));
          }
        })
        .catch(() => {});
    } else if (k === 'music') {
      const yt = l.k === 'yt',
        T = el('b', {}, yt ? 'Vidéo YouTube' : SPT[l.t] + ' Spotify');
      pic = el('img', { alt: '', className: yt ? 'yt' : 'sq', referrerPolicy: 'no-referrer' });
      if (yt) pic.src = `https://i.ytimg.com/vi/${l.id}/hqdefault.jpg`;
      lkInfo(l, (d) => {
        if (d) {
          T.textContent = d.t;
          if (!yt && d.i) pic.src = d.i;
        }
      });
      t = T;
      sub = yt ? 'YouTube' : 'Spotify';
      act = () => player(l);
      if (!yt) href = `https://open.spotify.com/${l.t}/${l.id}`;
    } else if (k === 'wiki') {
      if (wimg(m.wiki)) pic = el('img', { src: wimg(m.wiki), alt: '' });
      t = el('b', {}, brut(String(m.wiki.title)));
      sub = 'Wikipédia';
      act = () => wikiOpen(m.wiki);
    } else if (l?.k === 'map') {
      const o = mapInfo(l.u);
      if (o.lat !== undefined) pic = mapPic(o.lat, o.lon);
      t = el('b', {}, short(m.body));
      sub = 'Carte';
      href = l.u;
    } else t = el('p', {}, (m.body || (m.transcript ? '« ' + m.transcript + ' »' : sum(m))).slice(0, 260));
    return el(
      'div',
      { className: 'tl ' + k },
      el(
        href ? 'a' : 'button',
        {
          className: 'tb1',
          ...(href ? { href, target: '_blank', rel: 'noopener noreferrer' } : { onclick: () => act() }),
        },
        pic,
        t && el('span', { className: 'cp' }, t, sub && el('small', {}, sub)),
      ),
      el(
        'button',
        { className: 'by', ariaLabel: 'Voir le message dans la conversation', onclick: () => go(m) },
        av(nm(m.sender), false, m.sender),
        lab(m),
      ),
    );
  };
  const draw = () => {
    const l = L.filter((m) => !f || kd(m) === f).sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      ),
      G = new Map();
    l.forEach((m) => {
      const k = new Date(m.created_at).toLocaleDateString(LOC, { month: 'long', year: 'numeric' });
      G.has(k) ? G.get(k).push(m) : G.set(k, [m]);
    });
    body.replaceChildren(
      ...(l.length
        ? [...G].flatMap(([k, x]) => {
            const c = [el('div'), el('div')];
            x.forEach((m, i) => c[i % 2].append(tile(m)));
            return [el('h3', {}, k), el('div', { className: 'ms' }, ...c)];
          })
        : [
            el(
              'div',
              { className: 'no' },
              ico(I.al, 44),
              el('b', {}, f ? 'Rien dans cette catégorie' : 'L’album est vide'),
              el(
                'p',
                {},
                'Dans une conversation, appui long sur une photo, une chanson ou le bord d’un message, puis « Garder dans l’album ».',
              ),
            ),
          ]),
    );
  };
  const body = el('div', { className: 'bd' }),
    chips = el(
      'div',
      { className: 'ch' },
      ...AK.map(([k, t]) =>
        el(
          'button',
          {
            className: k === f ? 'on' : '',
            onclick: (e) => {
              f = k;
              chips.querySelector('.on')?.classList.remove('on');
              e.currentTarget.classList.add('on');
              draw();
            },
          },
          t,
        ),
      ),
    );
  if ($('dlg').open) close();
  V.replaceChildren(
    el(
      'nav',
      {},
      el(
        'button',
        { className: 'ic gl', ariaLabel: 'Fermer l’album', onclick: unalbum },
        ico('M15 5l-7 7 7 7', 26),
      ),
      el(
        'div',
        {},
        el('h2', {}, 'Album'),
        el(
          'small',
          {},
          (q ? rn(q) : 'Toutes les conversations') +
            ' · ' +
            L.length +
            (L.length > 1 || (!L.length && ul !== 'fr') ? ' souvenirs' : ' souvenir'),
        ),
      ),
    ),
    chips,
    body,
  );
  V.hidden = false;
  draw();
}
