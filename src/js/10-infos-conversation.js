// ---------- Conversation ----------
const togg = (t, v, f) =>
  el(
    'label',
    { className: 'ck' },
    el('span', {}, t),
    el('input', {
      type: 'checkbox',
      className: 'tg',
      checked: v,
      onchange: (e) => f(e.target.checked, e.target),
    }),
  );
function pick(ids, label, done) {
  const bx = ids.map((i) => el('input', { type: 'checkbox', value: i, checked: ids.length === 1 }));
  return [
    ...bx.map((b) =>
      el(
        'label',
        { className: 'ck' },
        av(people[b.value], false, b.value),
        el('span', {}, people[b.value]),
        b,
      ),
    ),
    el(
      'button',
      {
        className: 'go',
        onclick: () => {
          const p = bx.filter((b) => b.checked).map((b) => b.value);
          if (!p.length) return toast('Cochez au moins une personne.');
          done(p);
        },
      },
      label,
    ),
  ];
}
$('title').onkeydown = (e) => {
  if (e.key === 'Enter') $('title').click();
};
$('title').onclick = () => {
  const r = rooms.find((x) => x.id === cur);
  if (!r) return;
  const run = (f) => async () => {
    try {
      await f();
      close();
      await refresh();
    } catch (e) {
      oops(e);
    }
  };
  const mute = togg('Notifications', !r.muted, (v) => api.mute(r.id, !v).then(loadRooms).catch(oops));
  const eph = el(
    'label',
    {},
    'Messages éphémères (nouveaux messages)',
    el(
      'select',
      {
        onchange: (e) =>
          api
            .ttl(r.id, +e.target.value || null)
            .then(loadRooms)
            .then(() => toast('Réglage enregistré'))
            .catch(oops),
      },
      ...[
        [0, 'Désactivés'],
        [86400, '24 heures'],
        [604800, '7 jours'],
        [7776000, '90 jours'],
      ].map(([v, t]) => el('option', { value: v, selected: v === (r.ttl || 0) }, t)),
    ),
  );
  const wl = el(
    'div',
    { style: 'display:grid;gap:12px' },
    r.private && el('button', { className: 'alt', onclick: () => pvCheck(r) }, 'Vérifier le chiffrement'),
    !r.private &&
      !r.is_group &&
      !bots.has(other(r)) &&
      api.mkPriv &&
      el('button', { className: 'alt', onclick: () => pvAsk(r) }, '🔒 Passer en privé'),
    !r.private &&
      api.roomLang &&
      api.outils &&
      el(
        'label',
        {},
        'Traduire les messages reçus',
        el(
          'select',
          {
            onchange: (e) => {
              const v = e.target.value || null;
              api
                .roomLang(r.id, v)
                .then(loadRooms)
                .then(() => {
                  toast(
                    v ? 'Traduction activée. Les messages reçus passent par Claude.' : 'Traduction arrêtée',
                  );
                  return loadMsgs();
                })
                .catch(oops);
            },
          },
          el('option', { value: '', selected: !r.langs?.[me] }, 'Non'),
          ...Object.entries(RL).map(([k, v]) =>
            el('option', { value: k, selected: r.langs?.[me] === k }, 'En ' + v),
          ),
        ),
      ),
    Object.keys(r.langs || {}).some((u) => u !== me) &&
      el(
        'small',
        {},
        'Traduction automatique activée par ' +
          Object.entries(r.langs)
            .filter(([u]) => u !== me)
            .map(([u, l]) => nm(u) + ' (' + RL[l] + ')')
            .join(', ') +
          '. Vos messages passent donc par Claude.',
      ),
    !r.private && api.album && el('button', { className: 'alt', onclick: () => albumUI(r.id) }, 'Album'),
    el('button', { className: 'alt', onclick: () => wallUI(r.id) }, 'Fond d’écran'),
  );
  if (!r.is_group) {
    const u = other(r),
      bl = blocks.includes(u);
    let sure = false;
    return show(
      el('h2', {}, rn(r)),
      mute,
      eph,
      wl,
      !bots.has(u) &&
        el(
          'button',
          {
            className: 'alt' + (bl ? '' : ' err'),
            onclick: async (e) => {
              if (!bl && !sure) {
                sure = true;
                e.target.textContent = 'Confirmer : bloquer ' + rn(r);
                return;
              }
              try {
                await api.block(u, !bl);
                blocks = await api.blocks();
                close();
                toast(
                  bl
                    ? 'Contact débloqué'
                    : 'Contact bloqué : il ne peut plus vous écrire, vous appeler ni voir vos statuts.',
                );
              } catch (x) {
                oops(x);
              }
            },
          },
          bl ? 'Débloquer' : 'Bloquer ce contact',
        ),
    );
  }
  const n = el('input', { value: r.name, maxLength: 60, ariaLabel: 'Nom du groupe' }),
    rest = contacts().filter((i) => !r.reads[i] && !bots.has(i));
  let sure = false;
  show(
    el('h2', {}, 'Infos du groupe'),
    el(
      'div',
      { className: 'flex' },
      n,
      el(
        'button',
        { className: 'go', style: 'flex:none', onclick: run(() => api.rename(r.id, n.value)) },
        'OK',
      ),
    ),
    mute,
    eph,
    wl,
    el('div', { className: 'sec' }, Object.keys(r.reads).length + ' membres'),
    rest.length > 0 &&
      el(
        'button',
        {
          className: 'alt',
          onclick: () =>
            show(
              el('h2', {}, 'Ajouter au groupe'),
              ...pick(rest, 'Ajouter', (p) => run(() => api.addm(r.id, p))()),
            ),
        },
        'Ajouter des membres',
      ),
    ...Object.keys(r.reads).map((i) =>
      i === me
        ? el('div', { className: 'ln' }, av(people[i] || '?', false, i), nm(i))
        : el(
            'button',
            {
              className: 'ln',
              onclick: async () => {
                try {
                  const id = await api.create(null, [i], false);
                  close();
                  await loadRooms();
                  open(id);
                } catch (e) {
                  /blocked/.test(e?.message) ? toast('Cette personne est bloquée.') : oops(e);
                }
              },
            },
            av(people[i] || '?', false, i),
            nm(i),
          ),
    ),
    ai &&
      api.tool &&
      togg('Claude dans ce groupe', !!r.reads[ai], (v, i) =>
        (v ? api.addm(r.id, [ai]) : api.noai(r.id))
          .then(refresh)
          .then(() =>
            toast(v ? 'Claude a rejoint le groupe. Tout le monde le voit.' : 'Claude a quitté le groupe'),
          )
          .catch((e) => {
            i.checked = !v;
            oops(e);
          }),
      ),
    r.reads[ai] &&
      api.tool &&
      el(
        'button',
        { className: 'alt', onclick: () => tool({ kind: 'summary', room: r.id }, 'Résumé') },
        'Résumer les derniers messages',
      ),
    el(
      'button',
      {
        className: 'alt err',
        onclick: async (e) => {
          if (!sure) {
            sure = true;
            e.target.textContent = 'Confirmer : quitter le groupe';
            return;
          }
          try {
            await api.leave(r.id);
            close();
            $('back').click();
            await loadRooms();
          } catch (x) {
            oops(x);
          }
        },
      },
      'Quitter le groupe',
    ),
  );
};
