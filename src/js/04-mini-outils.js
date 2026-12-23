// ---------- Mini-outils : frais, listes, tirage ----------
const humans = (id) =>
    Object.keys(rooms.find((r) => r.id === id)?.reads || {})
      .filter((u) => !bots.has(u))
      .sort((a, b) => (people[a] || '').localeCompare(people[b] || '')),
  CURS = ['CHF', 'EUR', 'USD', 'GBP'],
  money = (n, c) =>
    Number(n).toLocaleString('fr-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + c;
// Parts égales au centime près : les centimes restants vont aux premiers de la liste
const parts = (e) => {
  const c = Math.round(e.amount * 100),
    l = [...e.split].sort(),
    q = Math.floor(c / l.length),
    k = c - q * l.length;
  return Object.fromEntries(l.map((u, i) => [u, q + (i < k ? 1 : 0)]));
};
function settle(L) {
  const B = {};
  for (const e of L) {
    const b = (B[e.currency] ??= {});
    b[e.payer] = (b[e.payer] || 0) + Math.round(e.amount * 100);
    for (const [u, c] of Object.entries(parts(e))) b[u] = (b[u] || 0) - c;
  }
  return Object.entries(B).flatMap(([cur, b]) => {
    const d = [],
      c = [],
      o = [];
    for (const [u, v] of Object.entries(b)) v < 0 ? d.push([u, -v]) : v > 0 && c.push([u, v]);
    const by = (x, y) => y[1] - x[1];
    while (d.length && c.length) {
      d.sort(by);
      c.sort(by);
      const n = Math.min(d[0][1], c[0][1]);
      o.push({ from: d[0][0], to: c[0][0], n: n / 100, cur });
      d[0][1] -= n;
      c[0][1] -= n;
      if (!d[0][1]) d.shift();
      if (!c[0][1]) c.shift();
    }
    return o;
  });
}
function expView(m) {
  const e = m.expenses,
    p = parts(e)[me];
  if (e.refund)
    return el(
      'div',
      { className: 'pq' },
      el('b', {}, '🤝 Remboursement'),
      el('small', {}, nm(e.payer) + ' → ' + nm(e.split[0])),
      el('div', { className: 'amt' }, money(e.amount, e.currency)),
      el(
        'button',
        {
          className: 'tb vt',
          onclick: (x) => {
            x.stopPropagation();
            fraisUI(m.room_id);
          },
        },
        'Voir les comptes',
      ),
    );
  return el(
    'div',
    { className: 'pq' },
    el('b', {}, brut(e.title)),
    el('div', { className: 'amt' }, money(e.amount, e.currency)),
    el('small', {}, 'Payé par ' + nm(e.payer) + ' · partagé entre ' + e.split.length),
    p !== undefined && el('small', {}, 'Votre part : ' + money(p / 100, e.currency)),
    el(
      'button',
      {
        className: 'tb vt',
        onclick: (x) => {
          x.stopPropagation();
          fraisUI(m.room_id);
        },
      },
      'Voir les comptes',
    ),
  );
}
async function fraisUI(room) {
  let L;
  try {
    L = await api.expenses(room);
  } catch (e) {
    return oops(e);
  }
  const T = settle(L),
    tot = {};
  L.filter((e) => !e.refund).forEach(
    (e) => (tot[e.currency] = (tot[e.currency] || 0) + Math.round(e.amount * 100)),
  );
  const pay = (t) =>
    show(
      el('h2', {}, 'Remboursement fait ?'),
      el(
        'p',
        { style: 'margin:0' },
        nm(t.from) +
          ' a remboursé ' +
          money(t.n, t.cur) +
          ' à ' +
          nm(t.to) +
          '. L’app note le remboursement, elle n’envoie pas d’argent.',
      ),
      el(
        'button',
        {
          className: 'go',
          onclick: async (e) => {
            e.target.disabled = true;
            try {
              await api.addExp(room, {
                title: 'Remboursement',
                amount: t.n,
                cur: t.cur,
                payer: t.from,
                split: [t.to],
                refund: true,
              });
              await loadMsgs(true);
              loadRooms();
              fraisUI(room);
            } catch (x) {
              e.target.disabled = false;
              oops(x);
            }
          },
        },
        'Oui, noter',
      ),
      el('button', { className: 'alt', onclick: () => fraisUI(room) }, 'Retour'),
    );
  show(
    el('h2', {}, 'Frais partagés'),
    el(
      'div',
      { className: 'flex' },
      api.outils && el('button', { className: 'go', onclick: () => scanUI(room) }, 'Scanner un ticket'),
      el('button', { className: api.outils ? 'alt' : 'go', onclick: () => expUI(room) }, 'Saisir'),
    ),
    ...(T.length
      ? [
          el('div', { className: 'sec', style: 'margin:4px 0 0' }, 'Qui doit à qui'),
          ...T.map((t) =>
            el(
              'div',
              { className: 'ln due' },
              el(
                'span',
                { style: 'flex:1' },
                el('b', {}, nm(t.from)),
                ' → ',
                el('b', {}, nm(t.to)),
                el('small', {}, money(t.n, t.cur)),
              ),
              (t.from === me || t.to === me) &&
                el('button', { className: 'alt', onclick: () => pay(t) }, 'Remboursé'),
            ),
          ),
        ]
      : [
          el(
            'p',
            { style: 'margin:0' },
            L.length ? 'Tout est réglé 🎉' : 'Aucune dépense. Prenez un ticket en photo pour commencer.',
          ),
        ]),
    ...(L.length
      ? [
          el(
            'div',
            { className: 'sec', style: 'margin:4px 0 0' },
            'Dépenses · total ' +
              (Object.entries(tot)
                .map(([c, n]) => money(n / 100, c))
                .join(' + ') || '0'),
          ),
          ...L.slice(0, 60).map((e) =>
            el(
              'button',
              {
                className: 'ln',
                onclick: () => {
                  close();
                  jump(room, e.message_id);
                },
              },
              el(
                'span',
                { style: 'flex:1;min-width:0' },
                el(
                  'span',
                  { style: 'display:block' },
                  e.refund ? '🤝 ' + nm(e.payer) + ' → ' + nm(e.split[0]) : e.title,
                ),
                el(
                  'small',
                  {},
                  (e.refund ? '' : nm(e.payer) + ' · ') +
                    new Date(e.spent_on + 'T12:00').toLocaleDateString(LOC, {
                      day: 'numeric',
                      month: 'short',
                    }),
                ),
              ),
              el('span', {}, money(e.amount, e.currency)),
            ),
          ),
        ]
      : []),
    el('small', {}, 'Pour corriger une dépense, supprimez son message puis saisissez-la à nouveau.'),
  );
}
const b64 = (b) =>
  new Promise((y, n) => {
    const q = new FileReader();
    q.onload = () => y(q.result.split(',')[1]);
    q.onerror = n;
    q.readAsDataURL(b);
  });
function scanUI(room) {
  const f = el('input', { type: 'file', accept: 'image/*' });
  f.onchange = async () => {
    const x = f.files[0];
    if (!x) return;
    let b;
    try {
      b = await jpeg(x, 1600);
    } catch (e) {
      return oops(e);
    }
    show(
      el('h2', {}, 'Lecture du ticket'),
      el('p', { className: 'rs' }, 'Claude cherche le total, la monnaie et la date…'),
    );
    const box = $('box').firstChild;
    let d;
    try {
      d = await api.outils({ action: 'scan', image: await b64(b) });
    } catch (e) {
      console.error(e);
    }
    if ($('box').firstChild !== box || !$('dlg').open) return;
    if (!d || d.error)
      toast(
        { no_receipt: 'Aucun total lisible. Saisissez-le à la main.' }[d?.error] ||
          AIERR[d?.error] ||
          'Lecture impossible. Saisissez le montant à la main.',
      );
    expUI(room, { ...(d?.error ? {} : d), blob: b, read: !!d && !d.error });
  };
  f.click();
}
function expUI(room, o = {}) {
  const H = humans(room),
    t = el('input', {
      maxLength: 120,
      value: o.title || '',
      placeholder: 'Courses, restaurant, essence…',
      ariaLabel: 'Dépense',
    }),
    a = el('input', {
      inputMode: 'decimal',
      value: o.amount ? String(o.amount.toFixed(2)) : '',
      placeholder: '0.00',
      ariaLabel: 'Montant',
    }),
    c = el(
      'select',
      { ariaLabel: 'Monnaie' },
      ...CURS.map((x) => el('option', { selected: x === (o.currency || conf('cur', 'CHF')) }, x)),
    ),
    p = el(
      'select',
      { ariaLabel: 'Payé par' },
      ...H.map((u) => el('option', { value: u, selected: u === me }, nm(u))),
    ),
    d = el('input', { type: 'date', value: o.date || locISO(new Date()).slice(0, 10), ariaLabel: 'Date' }),
    bx = H.map((u) => el('input', { type: 'checkbox', value: u, checked: true, onchange: () => calc() })),
    each = el('small', { ariaLive: 'polite' }),
    im = o.blob && el('input', { type: 'checkbox', checked: true });
  const val = () => {
      const n = Number(a.value.replace(/[\s'’]/g, '').replace(',', '.'));
      return n > 0 && n <= 1e6 ? Math.round(n * 100) / 100 : 0;
    },
    calc = () => {
      const n = bx.filter((b) => b.checked).length,
        v = val();
      each.textContent = v && n ? 'Environ ' + money(v / n, c.value) + ' par personne' : '';
    };
  a.oninput = c.onchange = calc;
  show(
    el('h2', {}, o.read ? 'Vérifiez le ticket' : 'Nouvelle dépense'),
    o.read &&
      el(
        'p',
        { className: o.sure === false ? 'warn' : '', style: 'margin:0' },
        o.sure === false
          ? 'Le total n’est pas certain : comparez avec le ticket.'
          : 'Claude a lu le ticket. Comparez le total avant d’enregistrer.',
      ),
    o.blob && el('img', { src: URL.createObjectURL(o.blob), alt: 'Ticket', className: 'tk1' }),
    el('label', {}, 'Dépense', t),
    el(
      'div',
      { className: 'flex' },
      el('label', { style: 'flex:2;min-width:0' }, 'Montant', a),
      el('label', { style: 'flex:1;min-width:0' }, 'Monnaie', c),
    ),
    el(
      'div',
      { className: 'flex' },
      el('label', { style: 'flex:1;min-width:0' }, 'Payé par', p),
      el('label', { style: 'flex:1;min-width:0' }, 'Date', d),
    ),
    el('div', { className: 'sec', style: 'margin:0' }, 'Partagé entre'),
    ...bx.map((b) =>
      el(
        'label',
        { className: 'ck' },
        av(people[b.value] || '?', false, b.value),
        el('span', {}, nm(b.value)),
        b,
      ),
    ),
    each,
    im && el('label', { className: 'ck' }, el('span', {}, 'Joindre la photo du ticket'), im),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          const v = val(),
            w = bx.filter((b) => b.checked).map((b) => b.value);
          if (!t.value.trim()) return toast('Donnez un nom à la dépense.');
          if (!v) return toast('Vérifiez le montant.');
          if (!w.length) return toast('Choisissez au moins une personne.');
          e.target.disabled = true;
          setConf('cur', c.value);
          try {
            await api.addExp(room, {
              title: t.value.trim(),
              amount: v,
              cur: c.value,
              payer: p.value,
              split: w,
              day: d.value || null,
              image: im?.checked ? await api.upload(room, o.blob) : null,
            });
            if (cur === room) await loadMsgs(true);
            loadRooms();
            fraisUI(room);
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Enregistrer',
    ),
  );
  calc();
}
function listUI(room) {
  const t = el('input', { maxLength: 120, placeholder: 'Courses pour Noël', ariaLabel: 'Titre' }),
    x = el('textarea', {
      rows: 6,
      className: 'ta',
      placeholder: 'Un élément par ligne',
      ariaLabel: 'Éléments',
    });
  show(
    el('h2', {}, 'Nouvelle liste'),
    el('label', {}, 'Titre', t),
    el('label', {}, 'Éléments', x),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          const l = x.value
            .split('\n')
            .map((i) => i.trim())
            .filter(Boolean);
          if (!t.value.trim()) return toast('Donnez un titre.');
          if (!l.length) return toast('Ajoutez au moins un élément.');
          e.target.disabled = true;
          try {
            await api.mkList(room, t.value.trim(), l.slice(0, 60));
            close();
            await loadMsgs(true);
            loadRooms();
          } catch (z) {
            e.target.disabled = false;
            oops(z);
          }
        },
      },
      'Envoyer la liste',
    ),
    el('small', {}, 'Chacun peut cocher et ajouter des éléments.'),
  );
  t.focus();
}
function listView(m) {
  const p = { ...m.polls, question: brut(m.polls.question) },
    V = m.poll_votes || [],
    n = new Set(V.map((v) => v.choice)).size;
  return el(
    'div',
    { className: 'pq' },
    el('b', {}, p.question),
    el('small', {}, n + ' sur ' + p.options.length),
    ...p.options.map((o, i) => {
      const w = V.find((v) => v.choice === i);
      return el(
        'button',
        {
          className: 'po li' + (w ? ' ok' : ''),
          ariaPressed: String(!!w),
          onclick: async (e) => {
            e.stopPropagation();
            m.poll_votes = w ? V.filter((v) => v.choice !== i) : [...V, { user_id: me, choice: i }];
            drawMsgs();
            try {
              await api.tick(m.id, i, !w);
            } catch (x) {
              oops(x);
            }
            loadMsgs();
          },
        },
        el('span', { className: 'ck2 sq' + (w ? ' on' : ''), style: 'flex:none' }, w && ico(TICK, 15)),
        el('span', {}, brut(String(o))),
        w && el('em', {}, nm(w.user_id)),
      );
    }),
    p.options.length < 60 &&
      el(
        'button',
        {
          className: 'tb vt',
          onclick: (e) => {
            e.stopPropagation();
            const i = el('input', { maxLength: 100, ariaLabel: 'Élément' });
            show(
              el('h2', {}, 'Ajouter à la liste'),
              i,
              el(
                'button',
                {
                  className: 'go',
                  onclick: () => {
                    if (i.value.trim())
                      api
                        .addItem(m.id, i.value.trim())
                        .then(() => {
                          close();
                          return loadMsgs();
                        })
                        .catch(oops);
                  },
                },
                'Ajouter',
              ),
            );
            i.focus();
          },
        },
        '+ Ajouter',
      ),
  );
}
function drawUI(room) {
  const H = humans(room);
  if (H.length < 3) return toast('Il faut au moins trois personnes dans le groupe.');
  const t = el('input', { maxLength: 120, value: 'Cadeaux de Noël', ariaLabel: 'Titre' }),
    bx = H.map((u) => el('input', { type: 'checkbox', value: u, checked: true }));
  show(
    el('h2', {}, 'Tirage au sort'),
    el(
      'p',
      { style: 'margin:0' },
      'Chacun tire une autre personne. Personne ne voit le résultat des autres, pas même vous.',
    ),
    el('label', {}, 'Titre', t),
    ...bx.map((b) =>
      el(
        'label',
        { className: 'ck' },
        av(people[b.value] || '?', false, b.value),
        el('span', {}, nm(b.value)),
        b,
      ),
    ),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          const w = bx.filter((b) => b.checked).map((b) => b.value);
          if (!t.value.trim()) return toast('Donnez un titre.');
          if (w.length < 3) return toast('Choisissez au moins trois personnes.');
          e.target.disabled = true;
          try {
            await api.mkDraw(room, t.value.trim(), w);
            close();
            await loadMsgs(true);
            loadRooms();
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Lancer le tirage',
    ),
  );
}
const drawView = (m) =>
  el(
    'div',
    { className: 'pq' },
    el('b', {}, '🎁 ' + m.polls.question),
    el('small', {}, 'Entre ' + m.polls.options.join(', ')),
    el(
      'button',
      {
        className: 'tb vt',
        onclick: async (e) => {
          e.stopPropagation();
          try {
            const u = await api.myDraw(m.id);
            show(
              el('h2', {}, m.polls.question),
              u
                ? el(
                    'div',
                    { className: 'dr' },
                    av(people[u] || '?', false, u),
                    el('p', {}, 'Vous avez tiré'),
                    el('b', {}, people[u] || '?'),
                  )
                : el('p', { style: 'margin:0' }, 'Vous ne participez pas à ce tirage.'),
              u && el('small', {}, 'Gardez-le pour vous 🤫'),
            );
          } catch (x) {
            oops(x);
          }
        },
      },
      'Voir qui j’ai tiré',
    ),
  );
