// ---------- Statuts ----------
const TINT = ['#6b2159', '#0f5c63', '#8a3324', '#23478a', '#2f6b35', '#3b3340'];
let stats = [];
async function loadStat() {
  if (!api?.statuses) return;
  try {
    stats = await api.statuses();
    drawStat();
  } catch (e) {
    console.error(e);
  }
}
const seenS = (x) => x.user_id === me || x.status_views.some((v) => v.viewer === me);
function drawStat() {
  const by = {};
  stats.forEach((x) => (by[x.user_id] ??= []).push(x));
  const cell = (u, t, l, f) =>
    el(
      'button',
      { onclick: f },
      el(
        'span',
        { className: 'ring' + (!l ? ' add' : l.every(seenS) ? '' : ' un') },
        av(u === me ? people[me] || '?' : people[u], false, u),
      ),
      el('span', {}, t),
    );
  const oth = Object.keys(by)
    .filter((u) => u !== me && people[u])
    .sort((a, b) => by[a].every(seenS) - by[b].every(seenS) || by[b].at(-1).id - by[a].at(-1).id);
  $('stat').replaceChildren(
    cell(me, 'Mon statut', by[me], () => (by[me] ? view(me) : compose())),
    ...oth.map((u) => cell(u, people[u], by[u], () => view(u))),
  );
}
function compose() {
  let tint = 0;
  const t = el('textarea', {
      maxLength: 500,
      rows: 4,
      placeholder: 'Quoi de neuf ?',
      ariaLabel: 'Texte du statut',
      style:
        'border:0;border-radius:18px;padding:16px;font-size:20px;color:#fff;resize:none;width:100%;background:' +
        TINT[0],
    }),
    f = el('input', { type: 'file', accept: 'image/*', hidden: true });
  const send = async (m, b) => {
    try {
      toast('Publication…');
      await api.say(m, b);
      close();
      await loadStat();
      toast('Statut publié pour 24 heures');
    } catch (e) {
      oops(e);
    }
  };
  f.onchange = async () => {
    const x = f.files[0];
    if (x)
      try {
        await send({ body: t.value.trim() || null, tint }, await jpeg(x, 1600));
      } catch (e) {
        oops(e);
      }
  };
  const sw = el(
    'div',
    { className: 'sw' },
    ...TINT.map((c, i) =>
      el('button', {
        style: 'background:' + c,
        className: i ? '' : 'on',
        ariaLabel: 'Couleur ' + (i + 1),
        onclick: (e) => {
          tint = i;
          t.style.background = c;
          sw.querySelector('.on').classList.remove('on');
          e.currentTarget.classList.add('on');
        },
      }),
    ),
  );
  show(
    el('h2', {}, 'Nouveau statut'),
    t,
    sw,
    el(
      'button',
      { className: 'go', onclick: () => t.value.trim() && send({ body: t.value.trim(), tint }) },
      'Publier',
    ),
    el('button', { className: 'alt', onclick: () => f.click() }, 'Publier une photo'),
    f,
    el('small', {}, 'Visible 24 heures par les personnes avec qui vous avez une conversation.'),
  );
  t.focus();
}
let svt;
function unview() {
  clearTimeout(svt);
  $('sv').hidden = true;
  $('sv').replaceChildren();
  loadStat();
}
function view(u, i) {
  const l = stats.filter((x) => x.user_id === u);
  i ??= Math.max(
    0,
    l.findIndex((x) => !seenS(x)),
  );
  const x = l[i];
  if (!x) return unview();
  clearTimeout(svt);
  if (!seenS(x)) {
    x.status_views.push({ viewer: me });
    api.saw(x.id).catch((e) => console.error(e));
  }
  const next = () => (i < l.length - 1 ? view(u, i + 1) : unview()),
    V = $('sv'),
    bd = el('div', {
      className: 'bd',
      onclick: (e) => (e.clientX < innerWidth / 3 && i ? view(u, i - 1) : next()),
    });
  if (x.image_path) {
    const g = el('img', { alt: x.body || 'Photo' });
    api
      .simg(x.image_path)
      .then((s) => (g.src = s))
      .catch(() => {});
    bd.append(g);
    if (x.body) bd.append(el('span', { style: 'font-size:18px' }, x.body));
  } else bd.append(x.body);
  const inp = el('input', {
    placeholder: 'Répondre à ' + nm(u),
    maxLength: 1000,
    ariaLabel: 'Réponse',
    onfocus: () => clearTimeout(svt),
  });
  V.style.background = x.image_path ? '#120810' : TINT[x.tint];
  V.hidden = false;
  V.replaceChildren(
    el('div', {}, ...l.map((_, k) => el('i', { className: k <= i ? 'on' : '' }))),
    el(
      'div',
      { className: 'hd' },
      av(people[u] || '?', false, u),
      el('span', {}, el('b', {}, nm(u)), el('div', { style: 'font-size:14px' }, when(x.created_at))),
      el('button', { className: 'ic', ariaLabel: 'Fermer', onclick: unview }, ico('M6 6l12 12M18 6L6 18')),
    ),
    bd,
    u === me
      ? el(
          'div',
          { className: 'ft' },
          el(
            'span',
            { style: 'flex:1' },
            x.status_views.length
              ? 'Vu par ' + x.status_views.map((v) => nm(v.viewer)).join(', ')
              : 'Pas encore vu',
          ),
          el(
            'button',
            {
              className: 'ic',
              ariaLabel: 'Ajouter un statut',
              onclick: () => {
                unview();
                compose();
              },
            },
            ico('M12 5v14M5 12h14'),
          ),
          el(
            'button',
            {
              className: 'ic',
              ariaLabel: 'Supprimer ce statut',
              onclick: () =>
                api
                  .unsay(x.id)
                  .then(() => {
                    toast('Statut supprimé');
                    unview();
                  })
                  .catch(oops),
            },
            ico('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13'),
          ),
        )
      : el(
          'form',
          {
            onsubmit: async (e) => {
              e.preventDefault();
              const t = inp.value.trim();
              if (!t) return;
              try {
                const id = await api.create(null, [u], false);
                if (
                  await post(
                    id,
                    {
                      body:
                        '↩ Statut' + (x.body ? ' « ' + x.body.slice(0, 80) + ' »' : ' (photo)') + '\n' + t,
                    },
                    true,
                  )
                )
                  toast('Réponse envoyée');
                unview();
              } catch (e) {
                oops(e);
              }
            },
          },
          inp,
          el('button', { className: 'ic', ariaLabel: 'Envoyer' }, ico('M12 19V5M5 12l7-7 7 7')),
        ),
  );
  if (u !== me) svt = setTimeout(next, x.image_path ? 7000 : 6000);
}
