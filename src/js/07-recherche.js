// ---------- Recherche : instantanée, ou en langage courant avec Claude ----------
const FK = [
    ['photo', 'Photos'],
    ['video', 'Vidéos'],
    ['audio', 'Vocaux'],
    ['file', 'Fichiers'],
    ['link', 'Liens'],
    ['poll', 'Sondages'],
    ['wiki', 'Wikipédia'],
  ],
  flat = (t) =>
    String(t || '')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase();
let S = null,
  ft,
  fn = 0;
const words = (q) => q.split(/[\s,;:!?.«»"'’()]+/).filter((w) => w.length > 1);
function findOn() {
  if (S) return;
  S = { kind: null, ai: null, hits: null, busy: false };
  $('fno').hidden = false;
  for (const i of ['stat', 'tips', 'rooms']) $(i).hidden = true;
  $('res').hidden = false;
  $('new').hidden = true;
  drawFind();
}
function findOff() {
  S = null;
  fn++;
  clearTimeout(ft);
  $('find').value = '';
  $('find').blur();
  $('fno').hidden = true;
  $('res').hidden = true;
  $('res').replaceChildren();
  if (tab === 'chat') for (const i of ['stat', 'tips', 'rooms', 'new']) $(i).hidden = false;
  drawRooms();
}
// Réponse rédigée : Claude lit les messages utiles, sauf ceux des conversations privées
const canRep = () => !!(ai && api.question && mcp.allowed && !mcp.closed);
const repOk = () =>
  flag('lit') ||
  new Promise((done) => {
    $('dlg').addEventListener('close', () => done(!!flag('lit')), { once: true });
    show(
      el('h2', {}, 'Claude va lire vos messages'),
      el(
        'p',
        { style: 'margin:0' },
        'Pour répondre, il lit les messages utiles de vos conversations assistées ✦ et des groupes où il a été ajouté. Ils sont transmis à Anthropic. Vos conversations privées 🔒 restent fermées.',
      ),
      el(
        'button',
        {
          className: 'go',
          onclick: () => {
            mark('lit');
            close();
          },
        },
        'Continuer',
      ),
      el('button', { className: 'alt', onclick: close }, 'Annuler'),
    );
  });
async function askRep(q) {
  if (q) $('find').value = q;
  q = $('find').value.trim();
  if (!q || !S || S.busy) return;
  $('find').blur();
  clearTimeout(ft);
  if (!(await repOk()) || !S) return;
  Object.assign(S, { busy: true, kind: null, ai: null, hits: null, rep: null });
  const n = ++fn;
  drawFind();
  let d;
  try {
    d = await api.question(q);
  } catch (e) {
    console.error(e);
  }
  if (!S) return;
  S.busy = false;
  if (n !== fn) return;
  if (d?.reponse) {
    S.rep = { ...d, q };
    drawFind();
    $('res').scrollTop = 0;
  } else {
    toast(AIERR[d?.error] || 'Claude ne répond pas : recherche simple.');
    runFind();
  }
}
// La question et la réponse passent dans la conversation avec Claude, où l'on peut enchaîner
async function repSuite(d) {
  try {
    let id = rooms.find((r) => !r.is_group && other(r) === ai)?.id;
    if (!id) {
      id = await api.create(null, [ai], false);
      await loadRooms();
    }
    await api.send(id, { body: (d.q + '\n\n✦ ' + d.reponse).slice(0, 3900) });
    findOff();
    await open(id);
    toast('Écrivez la suite : Claude a la question et la réponse.');
  } catch (e) {
    oops(e);
  }
}
const repView = (d) => [
  el(
    'div',
    { className: 'rep' },
    el('div', { className: 'reph' }, ico(I.ai, 18), el('b', {}, 'Réponse de Claude')),
    ...d.reponse
      .split(/\n+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) =>
        /^[-•]\s/.test(t)
          ? el('p', { className: 'li' }, brut(t.replace(/^[-•]\s+/, '')))
          : el('p', {}, brut(t.replace(/\*\*/g, ''))),
      ),
    el('small', {}, 'Visible par vous seul. Elle peut contenir des erreurs : vérifiez avec les messages.'),
    el('button', { className: 'alt', onclick: () => repSuite(d) }, 'Continuer avec Claude'),
  ),
  ...(d.brouillon && rooms.some((r) => r.id === d.brouillon.conversation)
    ? [
        el('p', { className: 'gh', style: 'margin:12px 0 6px' }, 'Brouillon pour ' + d.brouillon.nom),
        el(
          'div',
          { className: 'rep' },
          el('p', {}, brut(d.brouillon.texte)),
          el(
            'button',
            {
              className: 'go',
              onclick: () => {
                const { conversation: id, texte } = d.brouillon;
                findOff();
                mcp.drafts[id] = texte;
                open(id);
              },
            },
            'Ouvrir dans la conversation',
          ),
        ),
      ]
    : []),
  ...(d.messages?.length
    ? [
        el('p', { className: 'gh', style: 'margin:12px 0 2px' }, 'D’après ces messages'),
        ...d.messages.map((m) => {
          const r = rooms.find((x) => x.id === m.conversation),
            my = m.de === 'moi',
            n = my ? people[me] || 'Vous' : m.de;
          return el(
            'button',
            {
              className: 'row',
              onclick: () => {
                findOff();
                jump(m.conversation, m.id);
              },
            },
            av(n, false, my ? me : Object.keys(people).find((u) => people[u] === m.de)),
            el(
              'span',
              { className: 'x' },
              el(
                'b',
                {},
                (my ? 'Vous' : m.de) + (r ? (r.is_group ? ' · ' + rn(r) : my ? ' → ' + rn(r) : '') : ''),
              ),
              el('small', {}, brut(m.texte)),
            ),
            el('span', { className: 'z' }, when(m.date)),
          );
        }),
      ]
    : []),
];
$('find').onfocus = findOn;
$('fno').onclick = findOff;
$('find').onkeydown = (e) => {
  if (e.key === 'Escape') findOff();
};
$('fbar').onsubmit = (e) => {
  e.preventDefault();
  const q = $('find').value.trim();
  if (!q) return;
  if (ai && api.find && (/\?/.test(q) || words(q).length > 3)) canRep() ? askRep() : askFind();
  else {
    $('find').blur();
    runFind();
  }
};
$('find').oninput = () => {
  findOn();
  S.rep = null;
  S.ai = null;
  S.hits = null;
  clearTimeout(ft);
  drawFind();
  if (words($('find').value).length || S.kind) ft = setTimeout(runFind, 250);
};
async function runFind() {
  if (!S) return;
  const n = ++fn,
    q = $('find').value.trim(),
    a = S.ai,
    w = words(q);
  if (!a && !w.length && !S.kind) {
    S.hits = null;
    return drawFind();
  }
  let who = null;
  if (a?.from) {
    const f = flat(a.from);
    who =
      f === 'moi'
        ? me
        : Object.keys(people).find((u) => flat(people[u]).split(' ')[0] === f.split(' ')[0]) || null;
    a.miss = !who;
  }
  const day = (d) => (d ? new Date(d + 'T00:00').toISOString() : null);
  try {
    const h = await api.search({
      terms: a ? a.terms : w,
      every_term: !a,
      who,
      kind: S.kind || a?.kind || null,
      since: day(a?.since),
      until: day(a?.until),
    });
    if (n !== fn || !S) return;
    S.hits = h;
  } catch (e) {
    if (n !== fn || !S) return;
    S.hits = [];
    oops(e);
  }
  drawFind();
}
async function askFind(q) {
  if (q) $('find').value = q;
  q = $('find').value.trim();
  if (!q || !S || S.busy) return;
  $('find').blur();
  clearTimeout(ft);
  S.busy = true;
  S.kind = null;
  S.ai = null;
  const n = ++fn;
  drawFind();
  let d;
  try {
    d = await api.find(q);
  } catch (e) {
    console.error(e);
  }
  if (!S || n !== fn) {
    if (S) S.busy = false;
    return;
  }
  S.busy = false;
  if (!d || d.error) toast(AIERR[d?.error] || 'Claude ne répond pas : recherche simple.');
  else S.ai = d;
  runFind();
}
function hl(t, w) {
  t = String(t || '');
  const k = w.map(flat).filter((x) => x.length > 1);
  if (!k.length) return [t.slice(0, 160)];
  const ch = [...t],
    f = ch.map((c) => flat(c)[0] || ' ').join(''),
    on = new Array(ch.length).fill(false);
  let first = -1;
  for (const x of k) {
    let i = -1;
    while ((i = f.indexOf(x, i + 1)) >= 0) {
      if (first < 0 || i < first) first = i;
      on.fill(true, i, i + x.length);
    }
  }
  const a = Math.max(0, first - 40),
    out = [a ? '…' : ''];
  for (let i = a, e = Math.min(ch.length, a + 170); i < e;) {
    const y = on[i];
    let j = i;
    while (j < e && on[j] === y) j++;
    const p = ch.slice(i, j).join('');
    out.push(y ? el('mark', {}, p) : p);
    i = j;
  }
  return out;
}
function drawFind() {
  if (!S) return;
  const q = $('find').value.trim(),
    a = S.ai,
    w = a ? a.terms : words(q),
    P = [],
    can = ai && api.find;
  P.push(
    el(
      'div',
      { className: 'fk' },
      ...FK.map(([k, t]) =>
        el(
          'button',
          {
            className: (S.kind || a?.kind) === k ? 'on' : '',
            ariaPressed: String((S.kind || a?.kind) === k),
            onclick: () => {
              const was = (S.kind || a?.kind) === k;
              if (a) a.kind = null;
              S.kind = was ? null : k;
              S.hits = null;
              drawFind();
              runFind();
            },
          },
          t,
        ),
      ),
    ),
  );
  if (S.busy)
    P.push(
      el(
        'div',
        { className: 'ask' },
        el('span', { className: 'ib' }, ico(I.ai, 20)),
        el('span', {}, el('b', {}, canRep() ? 'Claude lit vos messages…' : 'Claude réfléchit…')),
      ),
    );
  else if (S.rep) return $('res').replaceChildren(...P, ...repView(S.rep));
  else if (a) {
    const c = [
      a.terms.length && T('mots') + ' : ' + a.terms.join(', '),
      a.from && (a.miss ? T('« ' + a.from + ' » n’est pas dans vos contacts') : T('de') + ' ' + a.from),
      a.since &&
        T(
          'depuis le ' +
            new Date(a.since + 'T00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long' }),
        ),
      a.until &&
        T(
          'avant le ' +
            new Date(a.until + 'T00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long' }),
        ),
    ].filter(Boolean);
    P.push(
      el(
        'div',
        { className: 'ask' },
        el('span', { className: 'ib' }, ico(I.ai, 20)),
        el(
          'span',
          {},
          el('b', {}, 'Claude a compris'),
          el('small', {}, c.join(' · ') || 'tous les messages de ce type'),
        ),
      ),
    );
  } else if (q && can)
    P.push(
      el(
        'button',
        { className: 'ask', onclick: () => (canRep() ? askRep() : askFind()) },
        el('span', { className: 'ib' }, ico(I.ai, 20)),
        el(
          'span',
          { style: 'flex:1' },
          el('b', {}, 'Demander à Claude'),
          el(
            'small',
            {},
            canRep() ? 'Il lit les messages utiles et répond' : 'Il lit la question, pas vos messages',
          ),
        ),
        ico(CH, 18),
      ),
    );
  if (!q && !S.kind) {
    if (can)
      P.push(
        el('p', { className: 'gh', style: 'margin:8px 0' }, 'Posez une vraie question'),
        ...(canRep()
          ? [
              'Qu’est-ce que j’ai promis cette semaine ?',
              'Qui attend une réponse de ma part ?',
              'Quels rendez-vous sont prévus ?',
            ]
          : [
              'Le dernier lien qu’on m’a envoyé',
              'Les photos de cette semaine',
              'Quand est-ce qu’on se voit ?',
            ]
        ).map((t) =>
          el(
            'button',
            {
              className: 'ask',
              style: 'background:var(--soft)',
              onclick: () => (canRep() ? askRep(T(t)) : askFind(t)),
            },
            el('span', { style: 'flex:1' }, t),
            ico(CH, 18),
          ),
        ),
      );
    else P.push(el('p', { style: 'color:var(--dim)' }, 'Un nom, un mot, ou un filtre ci-dessus.'));
  }
  if (q && !a && !S.kind) {
    const f = flat(q),
      L = rooms.filter(
        (r) =>
          flat(rn(r)).includes(f) ||
          (r.is_group && Object.keys(r.reads).some((u) => u !== me && flat(people[u]).startsWith(f))),
      );
    if (L.length)
      P.push(
        el('p', { className: 'gh', style: 'margin:8px 0 2px' }, 'Conversations'),
        ...L.slice(0, 6).map((r) =>
          el(
            'button',
            {
              className: 'row',
              onclick: () => {
                findOff();
                open(r.id);
              },
            },
            av(rn(r), r.is_group, !r.is_group && other(r)),
            el(
              'span',
              { className: 'x' },
              el('b', {}, ...hl(rn(r), [q])),
              r.is_group && el('small', {}, Object.keys(r.reads).map(nm).join(', ')),
            ),
          ),
        ),
      );
    S.rooms = L.length;
  } else S.rooms = 0;
  const H = (S.hits || []).filter((m) => rooms.some((r) => r.id === m.room_id)),
    go = (m) => () => {
      const x = m.room_id,
        y = m.id;
      findOff();
      jump(x, y);
    },
    ph = H.filter((m) => m.image_path),
    ot = H.filter((m) => !m.image_path);
  // Historiques WhatsApp : cherchés sur l'appareil, sans passer par le serveur
  const wa = S.kind || a?.kind || !w.length ? [] : waTrouve(w);
  if (ph.length)
    P.push(
      el('p', { className: 'gh', style: 'margin:8px 0 6px' }, 'Photos'),
      el(
        'div',
        { className: 'gr' },
        ...ph.map((m) => {
          const g = el('img', {
            alt: 'Photo de ' + nm(m.sender) + ', ' + when(m.created_at),
            loading: 'lazy',
          });
          api
            .img(m.image_path)
            .then((u) => (g.src = u))
            .catch(() => {});
          return el('button', { onclick: go(m) }, g);
        }),
      ),
    );
  if (ot.length)
    P.push(
      el('p', { className: 'gh', style: 'margin:8px 0 2px' }, 'Messages'),
      ...ot.map((m) => {
        const r = rooms.find((x) => x.id === m.room_id),
          t = m.body || m.transcript || (m.wiki ? m.wiki.title : m.file_name) || '';
        return el(
          'button',
          { className: 'row', onclick: go(m) },
          av(nm(m.sender), false, m.sender),
          el(
            'span',
            { className: 'x' },
            el('b', {}, nm(m.sender) + (r.is_group ? ' · ' + rn(r) : m.sender === me ? ' → ' + rn(r) : '')),
            el(
              'small',
              {},
              m.file_type?.startsWith('audio/') ? '🎤 ' : m.file_path ? '📎 ' : m.wiki ? 'W ' : '',
              ...hl(t, w),
            ),
          ),
          el('span', { className: 'z' }, when(m.created_at)),
        );
      }),
    );
  if (wa.length)
    P.push(
      el('p', { className: 'gh', style: 'margin:8px 0 2px' }, 'Historique WhatsApp'),
      ...wa.map(({ room, i }) => {
        const J = waJ[room],
          m = J.M[i],
          r = rooms.find((x) => x.id === room),
          q = J.a.qui[m.k];
        return el(
          'button',
          {
            className: 'row',
            onclick: () => {
              findOff();
              waAller(room, i);
            },
          },
          av(q),
          el(
            'span',
            { className: 'x' },
            el('b', {}, brut(q + (r && rn(r) !== q ? ' · ' + rn(r) : ''))),
            el('small', {}, ...hl(m.x, w)),
          ),
          el('span', { className: 'z' }, brut(new Date(m.t).toLocaleDateString(LOC))),
        );
      }),
    );
  if (S.hits && !H.length && !S.rooms && !S.busy && !wa.length)
    P.push(
      el(
        'p',
        { style: 'color:var(--dim);padding:12px 0' },
        a
          ? 'Rien trouvé avec ces critères. Reformulez, ou essayez un seul mot.'
          : can
            ? 'Rien trouvé avec ces mots. Claude peut essayer avec des synonymes.'
            : 'Rien trouvé.',
      ),
    );
  $('res').replaceChildren(...P);
}
async function jump(room, id) {
  $('find').blur();
  if (cur !== room) await open(room);
  for (let i = 0; i < 15 && more && !msgs.some((m) => m.id === id); i++) await older();
  if (waJ[room] && !document.querySelector(`[data-id="${id}"]`)) {
    waJ[room].n = 1e9;
    drawMsgs();
  }
  const e = document.querySelector(`[data-id="${id}"]`);
  if (e) {
    atEnd = false;
    e.scrollIntoView({ block: 'center' });
    e.classList.add('flash');
  } else toast('Ce message n’est plus disponible.');
}
new ResizeObserver(
  () =>
    document.documentElement.style.setProperty('--foot', $('foot').offsetHeight + 'px') ||
    (cur && atEnd && ($('msgs').scrollTop = 1e9)),
).observe($('foot'));
const who = async () => {
  const r = rooms.find((x) => x.id === cur);
  if (!r || r.is_group || !api.online || document.hidden) return;
  const id = cur,
    u = other(r),
    v = !bots.has(u) && (await api.online(u).catch(() => false));
  if (id === cur && v !== online) {
    online = v;
    head();
  }
};
setInterval(who, 1e4);
new ResizeObserver(() => {
  if (cur && atEnd) $('msgs').scrollTop = 1e9;
}).observe($('msgs'));
