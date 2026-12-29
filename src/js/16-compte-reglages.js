// ---------- Mon compte ----------
const reMe = async () => {
  people = await api.people();
  $('meb').replaceChildren(av(people[me] || '?', false, me));
  drawRooms();
  drawTab();
};
let tab = 'chat';
const TT = { chat: 'Communication', calls: 'Appels', people: 'Contacts', me: 'Réglages' };
document.querySelectorAll('#tabs button').forEach(
  (b) =>
    (b.onclick = () => {
      if (tab === b.dataset.t)
        return $(tab === 'chat' ? 'rooms' : 'pane').scrollTo({ top: 0, behavior: 'smooth' });
      tab = b.dataset.t;
      $('pane').scrollTop = 0;
      drawTab();
    }),
);
function drawTab() {
  const c = tab === 'chat';
  document
    .querySelectorAll('#tabs button')
    .forEach((b) => b.setAttribute('aria-selected', b.dataset.t === tab));
  $('h1').textContent = TT[tab];
  if (S) findOff();
  for (const i of ['fbar', 'stat', 'tips', 'rooms']) $(i).hidden = !c;
  $('pane').hidden = c;
  $('new').hidden = tab === 'me' || tab === 'calls';
  if (tab === 'me') settings();
  else if (tab === 'people') drawPeople();
  else if (tab === 'calls') drawCalls();
}
const chat = async (u) => {
  try {
    const id = await api.create(null, [u], false);
    close();
    await loadRooms();
    open(id);
  } catch (e) {
    /blocked/.test(e?.message) ? toast('Cette personne est bloquée.') : oops(e);
  }
};
const CH = 'M9 6l6 6-6 6',
  set = (i, t, f, o = {}) =>
    el(
      'button',
      { className: 'sr' + (o.red ? ' err' : ''), onclick: f },
      el('span', { className: 'ib', style: 'flex:none' }, ico(i, 20)),
      el('span', { style: 'flex:1' }, t),
      o.v && el('em', {}, o.v),
      !o.red && ico(CH, 18),
    );
const GR = 'M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-4 3-6 6-6s6 2 6 6M16 11a3 3 0 100-6M17 14c3 0 5 2 5 6',
  ADD = 'M10 12a4 4 0 100-8 4 4 0 000 8M3 21c0-5 3-7 7-7 2 0 3.500.5 4.500 1.300M18 14v7M14.500 17.500h7';
function newGroup() {
  const hum = contacts().filter((i) => !bots.has(i));
  if (!hum.length) return toast('Invitez d’abord un proche.');
  const name = el('input', { maxLength: 60, placeholder: 'Nom du groupe', ariaLabel: 'Nom du groupe' });
  show(
    el('h2', {}, 'Nouveau groupe'),
    name,
    ...pick(hum, 'Créer le groupe', async (p) => {
      try {
        const id = await api.create(name.value, p, true);
        close();
        await loadRooms();
        open(id);
      } catch (e) {
        oops(e);
      }
    }),
  );
}
function drawPeople() {
  const l = contacts();
  $('pane').replaceChildren(
    el(
      'div',
      { className: 'gp' },
      set(ADD, 'Inviter un proche', invite),
      set(GR, 'Nouveau groupe', newGroup),
      ...(api.mkPriv ? [set(LOCK, 'Conversation privée', pvNew)] : []),
    ),
    el('p', { className: 'gh' }, l.length + (l.length > 1 ? ' contacts' : ' contact')),
    ...l.map((u) =>
      el(
        'button',
        { className: 'row', onclick: () => chat(u) },
        av(people[u], false, u),
        el(
          'span',
          { className: 'x' },
          el('b', {}, people[u]),
          bots.has(u) && el('small', {}, u === ai ? 'Assistant IA' : 'Robot de test'),
        ),
      ),
    ),
  );
}
async function drawCalls() {
  const P = $('pane');
  if (!P.dataset.c) {
    P.replaceChildren(el('div', { className: 'sk' }, el('i'), el('u')));
  }
  let l = [];
  try {
    l = await api.calls();
  } catch (e) {
    console.error(e);
  }
  if (tab !== 'calls') return;
  l = l
    .map((m) => ({
      ...m,
      p: String(m.body).match(/^(📞|📹) Appel (audio|vidéo)(?: · (\d+:\d\d)| manqué)$/u),
    }))
    .filter((m) => m.p && rooms.some((r) => r.id === m.room_id));
  P.replaceChildren(
    ...(l.length
      ? l.map((m) => {
          const r = rooms.find((r) => r.id === m.room_id),
            mi = m.sender === me,
            v = m.p[2] === 'vidéo',
            miss = !m.p[3];
          return el(
            'div',
            { className: 'row' },
            av(rn(r), r.is_group, !r.is_group && other(r)),
            el(
              'span',
              { className: 'x' },
              el('b', { className: miss && !mi ? 'miss' : '' }, rn(r)),
              el(
                'small',
                {},
                T(mi ? 'Sortant' : 'Entrant') +
                  ' · ' +
                  T(v ? 'vidéo' : 'audio') +
                  ' · ' +
                  (miss ? T(mi ? 'sans réponse' : 'manqué') : m.p[3]),
              ),
            ),
            el('span', { className: 'z' }, when(m.created_at)),
            el(
              'button',
              {
                className: 'ic',
                ariaLabel: 'Rappeler ' + rn(r),
                onclick: async () => {
                  await open(r.id);
                  dial(v);
                },
              },
              ico(v ? 'M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500' : TEL, 23),
            ),
          );
        })
      : [
          el(
            'p',
            { style: 'padding:20px 4px;color:var(--dim)' },
            'Vos appels apparaîtront ici. Pour appeler, ouvrez une conversation et touchez le téléphone ou la caméra.',
          ),
        ]),
  );
}
const WALL = {
  '': ['Couleur', ''],
  soir: ['Soir', 'linear-gradient(160deg,#2b2f77,#7a3f8f 55%,#e08a6d)'],
  mer: ['Mer', 'linear-gradient(170deg,#bfe6ef,#5fb0c9 60%,#2c6f95)'],
  foret: ['Forêt', 'linear-gradient(165deg,#d5e6b5,#6fa36b 55%,#2d5f49)'],
  sable: ['Sable', 'linear-gradient(165deg,#fbe9cf,#f0c48f 60%,#d6906a)'],
  neige: [
    'Neige',
    'radial-gradient(circle at 20% 30%,#fff 0 3px,transparent 4px) 0 0/70px 70px,radial-gradient(circle at 70% 75%,#fff 0 2px,transparent 3px) 0 0/54px 54px,linear-gradient(#9fbad6,#5c7fa6)',
  ],
  pois: [
    'Pois',
    'radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--mine) 26%,transparent) 0 5px,transparent 6px) 0 0/34px 34px,var(--soft)',
  ],
};
const walls = () => {
  try {
    return JSON.parse(localStorage.walls || '{}') || {};
  } catch {
    return {};
  }
};
function paintWall() {
  const b = $('msgs'),
    v = cur && walls()[cur],
    p = typeof v === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(v),
    g = p ? `url("${v}")` : WALL[v]?.[1] || '';
  b.style.background = g;
  b.classList.toggle('wall', !!g);
  b.classList.toggle('pic', p);
}
function setWall(id, v) {
  const w = walls();
  if (v) w[id] = v;
  else delete w[id];
  try {
    localStorage.walls = JSON.stringify(w);
  } catch {
    toast('Mémoire pleine : retirez la photo de fond d’une autre conversation.');
    return false;
  }
  paintWall();
  return true;
}
function wallUI(id) {
  const v = walls()[id] || '',
    f = el('input', { type: 'file', accept: 'image/*', hidden: true });
  f.onchange = async () => {
    const x = f.files[0];
    if (!x) return;
    try {
      const b = await jpeg(x, 1000),
        u = await new Promise((y, n) => {
          const q = new FileReader();
          q.onload = () => y(q.result);
          q.onerror = n;
          q.readAsDataURL(b);
        });
      if (setWall(id, u)) close();
    } catch (e) {
      oops(e);
    }
  };
  show(
    el('h2', {}, 'Fond d’écran'),
    f,
    el(
      'div',
      { className: 'wp' },
      ...Object.entries(WALL).map(([k, [n, g]]) =>
        el(
          'button',
          {
            className: k === v ? 'on' : '',
            style:
              'background:' +
              (g || 'color-mix(in srgb,var(--mine) 22%,var(--soft))') +
              (k && k !== 'pois' ? ';color:' + (k === 'soir' ? '#fff' : '#1f141b') : ''),
            onclick: () => {
              setWall(id, k);
              close();
            },
          },
          n,
        ),
      ),
      el(
        'button',
        {
          className: v.startsWith('data:') ? 'on' : '',
          style: 'background:var(--soft)',
          onclick: () => f.click(),
        },
        'Ma photo…',
      ),
    ),
    el('small', {}, 'Visible seulement sur ce téléphone.'),
  );
}
const LOOK = [
  ['Prune', '#6b2159'],
  ['Océan', '#0b5876'],
  ['Forêt', '#22603d'],
  ['Nuit', '#2f3d91'],
  ['Terre', '#8a3a1c'],
  ['Graphite', '#3d3d45'],
];
const look = () => {
  try {
    return JSON.parse(localStorage.look || '{}') || {};
  } catch {
    return {};
  }
};
function setLook(o) {
  const t = { ...look(), ...o },
    h = document.documentElement;
  try {
    localStorage.look = JSON.stringify(t);
  } catch {}
  h.style.setProperty('--mine', t.c || '#6b2159');
  h.style.setProperty('--fs', (t.f || 16) + 'px');
  if (t.m) h.dataset.m = t.m;
  else delete h.dataset.m;
  if (tab === 'me') settings();
}
function lookUI() {
  const t = look(),
    seg = (l, v, f) => {
      const d = el(
        'div',
        { className: 'sg' },
        ...l.map(([k, n]) =>
          el(
            'button',
            {
              className: k === v ? 'on' : '',
              ariaPressed: String(k === v),
              onclick: (e) => {
                d.querySelector('.on')?.classList.remove('on');
                e.currentTarget.classList.add('on');
                f(k);
              },
            },
            n,
          ),
        ),
      );
      return d;
    };
  const cs = el(
    'div',
    { className: 'cs' },
    ...LOOK.map(([n, c]) =>
      el('button', {
        style: 'background:' + c,
        ariaLabel: n,
        title: n,
        className: c === (t.c || '#6b2159') ? 'on' : '',
        onclick: (e) => {
          cs.querySelector('.on')?.classList.remove('on');
          e.currentTarget.classList.add('on');
          setLook({ c });
        },
      }),
    ),
  );
  show(
    el('h2', {}, 'Apparence'),
    el('div', { className: 'sec', style: 'margin:0' }, 'Couleur'),
    cs,
    el('div', { className: 'sec', style: 'margin:0' }, 'Mode'),
    seg(
      [
        ['', 'Auto'],
        ['light', 'Clair'],
        ['dark', 'Sombre'],
      ],
      t.m || '',
      (m) => setLook({ m }),
    ),
    el('div', { className: 'sec', style: 'margin:0' }, 'Taille des messages'),
    seg(
      [
        [15, 'Petite'],
        [16, 'Normale'],
        [18, 'Grande'],
        [21, 'Maxi'],
      ],
      t.f || 16,
      (f) => setLook({ f }),
    ),
    el(
      'div',
      { style: 'background:var(--soft);border-radius:20px;padding:14px;display:grid;gap:6px' },
      el('div', { className: 'm end' }, el('p', {}, 'On se voit jeudi ?')),
      el('div', { className: 'm me end', style: 'justify-self:end' }, el('p', {}, 'Oui, avec plaisir !')),
    ),
    el('small', {}, 'Ces choix ne changent que ce téléphone.'),
  );
}
function profileUI() {
  const n = el('input', { value: people[me] || '', maxLength: 40, ariaLabel: 'Votre prénom' }),
    f = el('input', { type: 'file', accept: 'image/*', hidden: true });
  f.onchange = async () => {
    const x = f.files[0];
    if (!x) return;
    try {
      toast('Envoi…');
      await api.photo(await jpeg(x, 400, true));
      await reMe();
      close();
      toast('Photo mise à jour');
    } catch (e) {
      oops(e);
    }
  };
  show(
    el('h2', {}, 'Mon profil'),
    f,
    el(
      'button',
      { className: 'ln', onclick: () => f.click() },
      av(people[me] || '?', false, me),
      'Changer ma photo',
    ),
    el('label', {}, 'Prénom', n),
    el(
      'button',
      {
        className: 'go',
        onclick: async () => {
          if (!n.value.trim()) return;
          try {
            await api.name(n.value.trim());
            await reMe();
            close();
            toast('Profil enregistré');
          } catch (e) {
            oops(e);
          }
        },
      },
      'Enregistrer',
    ),
  );
}
function settings() {
  const G = (t, ...k) => {
      k = k.filter(Boolean);
      return k.length ? [t && el('p', { className: 'gh' }, t), el('div', { className: 'gp' }, ...k)] : [];
    },
    t = look();
  $('pane').replaceChildren(
    ...[
      el(
        'button',
        { className: 'pf', onclick: profileUI },
        av(people[me] || '?', false, me),
        el('span', { style: 'flex:1' }, el('b', {}, people[me] || ''), el('small', {}, 'Photo et prénom')),
        ico(CH, 20),
      ),
      ...G(
        '',
        canPush() &&
          togg('Notifications', pushed, async (v, i) => {
            if (v) {
              await enable();
              i.checked = pushed;
            } else await disable().catch(oops);
            settings();
          }),
        pushed &&
          api.pushHide &&
          phide !== null &&
          togg('Masquer le contenu', phide, async (v, i) => {
            try {
              phide = await api.pushHide(v);
              toast(
                phide
                  ? 'Les notifications diront seulement « Nouveau message ».'
                  : 'Le nom et le message s’afficheront.',
              );
            } catch (e) {
              i.checked = phide;
              oops(e);
            }
          }),
        togg('Sons dans l’app', conf('son', '1') === '1', (v) => {
          setConf('son', v ? '1' : '0');
          if (v) pop();
        }),
        pushed && set('M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4', 'Tester les notifications', notifTest),
        set(
          'M12 21a9 9 0 110-18c5 0 9 3 9 7 0 3-2 4-4 4h-2a2 2 0 00-1 4c0 2-1 3-2 3M7.500 11h.01M11 7.500h.01M15.500 8.500h.01',
          'Apparence',
          lookUI,
          { v: (LOOK.find((x) => x[1] === t.c) || LOOK[0])[0] },
        ),
        set(I.st, 'Messages importants', important),
      ),
      ...G(
        '',
        api.album && set(I.al, 'Album de famille', () => albumUI()),
        el(
          'label',
          { className: 'ck' },
          el('span', {}, 'Langue de l’app'),
          el(
            'select',
            {
              ariaLabel: 'Langue de l’app',
              style: 'width:auto',
              onchange: (e) => {
                try {
                  e.target.value ? (localStorage.ul = e.target.value) : delete localStorage.ul;
                  delete localStorage.uls;
                } catch {}
                location.reload();
              },
            },
            el('option', { value: '', selected: !ULS[conf('ul', '')] }, 'Automatique (' + ULS[ulAuto] + ')'),
            ...Object.entries(ULS).map(([k, v]) =>
              el('option', { value: k, selected: conf('ul', '') === k }, v),
            ),
          ),
        ),
        api.setLangs &&
          set(
            'M4 5h9M8.500 3v2M11 5c0 5-4 8-7 9M6 9c1 2 4 4 6 4.500M13 20l4-10 4 10M14.500 17h5',
            'Langues que je comprends',
            knowUI,
          ),
        el(
          'label',
          { className: 'ck' },
          el('span', {}, 'Langue de la dictée'),
          el(
            'select',
            {
              ariaLabel: 'Langue de la dictée',
              style: 'width:auto',
              onchange: (e) => {
                setConf('vl', e.target.value);
                toast('Dictée en ' + VL[e.target.value][0]);
              },
            },
            ...Object.entries(VL).map(([k, v]) => el('option', { value: k, selected: k === vlang() }, v[0])),
          ),
        ),
      ),
      ...G(
        '',
        set(ADD, 'Inviter un proche', invite),
        api.mkPriv && set(LOCK, 'Conversations privées', pvSettings),
        api.aiClose &&
          mcp.open &&
          set(I.ai, 'Claude lit mes messages', lireUI, { v: mcp.closed ? 'Non' : 'Oui' }),
        window.indexedDB && set('M12 4v11M7 10l5 5 5-5M4 20h16', 'Discussions WhatsApp', waUI),
        mcp.allowed && set(PLUG, 'Connecteur Claude', mcpUI, { v: mcp.since ? 'Branché' : '' }),
        !aiSt.on && aiSt.can_ask && set(I.ai, 'Demander l’accès à Claude', askAiUI),
        api.pass && set('M7 11h10v9H7zM9 11V8a3 3 0 016 0v3', 'Changer mon mot de passe', passUI),
      ),
      ...(admin
        ? G(
            'Administration',
            set(I.ai, 'Claude : usage et coût', adminUI),
            api.reports && set('M5 21V4h12l-2 4 2 4H5', 'Problèmes signalés', reportsUI),
            api.account &&
              set(
                'M15 8a4 4 0 11-4 4M11.500 11.500L4 19v2h3v-2h2v-2h2l2-2',
                'Mots de passe oubliés',
                accessUI,
              ),
            api.backup && set('M12 4v11M7 10l5 5 5-5M4 20h16', 'Sauvegarde', backupUI),
          )
        : []),
      ...G(
        '',
        api.report && set('M5 21V4h12l-2 4 2 4H5', 'Signaler un problème', reportUI),
        out && set('M14 4h5v16h-5M4 12h11M11 8l4 4-4 4', 'Se déconnecter', () => out.click(), { red: true }),
        api.account && !admin && set(I.rm, 'Supprimer mon compte', deleteUI, { red: true }),
      ),
      el(
        'p',
        { style: 'text-align:center;color:var(--dim);font-size:14px;margin:0 0 10px' },
        'Communication · version ' + APPV,
      ),
    ].filter(Boolean),
  );
}
// Archiver, supprimer
const ARC = 'M4 4h16v5H4zM6 9v11h12V9M10 13h4';
const archive = async (r, v) => {
  try {
    await api.archive(r.id, v);
    await loadRooms();
    toast(v ? 'Conversation archivée' : 'Conversation remise dans la liste', v && 'Annuler', () =>
      archive(r, false),
    );
  } catch (e) {
    oops(e);
  }
};
function archUI() {
  const A = rooms.filter((r) => r.archived && !r.gone);
  show(
    el('h2', {}, 'Archivées'),
    el('p', { style: 'margin:0;color:var(--dim)' }, 'Elles reviennent dans la liste au prochain message.'),
    ...A.map((r) =>
      el(
        'div',
        { className: 'ln' },
        el(
          'button',
          {
            className: 'ln',
            style: 'flex:1',
            onclick: () => {
              close();
              open(r.id);
            },
          },
          av(rn(r), r.is_group, !r.is_group && other(r)),
          rn(r),
        ),
        el(
          'button',
          {
            className: 'alt',
            style: 'min-height:42px;padding:6px 14px;font-size:15px',
            onclick: () => {
              close();
              archive(r, false);
            },
          },
          'Désarchiver',
        ),
      ),
    ),
  );
}
function delRoom(r) {
  const bot = !r.is_group && bots.has(other(r));
  show(
    el('h2', {}, r.is_group ? 'Quitter et supprimer ?' : 'Supprimer la conversation ?'),
    el(
      'p',
      { style: 'margin:0' },
      r.is_group
        ? 'Vous quittez « ' +
            rn(r) +
            ' » et ses messages disparaissent chez vous. Les autres membres gardent le groupe.'
        : bot
          ? 'Tous vos échanges avec Claude seront effacés, et il ne s’en souviendra plus. Il reste dans vos contacts.'
          : 'Tous les messages disparaissent chez vous. ' +
            rn(r) +
            ' garde sa copie et reste dans vos contacts.',
    ),
    el(
      'button',
      {
        className: 'alt err',
        onclick: async () => {
          try {
            if (cur === r.id) $('back').click();
            if (r.is_group) await api.leave(r.id);
            else await api.clear(r.id);
            delete vus[r.id];
            close();
            await loadRooms();
            toast(r.is_group ? 'Groupe quitté et supprimé' : 'Conversation supprimée');
          } catch (e) {
            oops(e);
          }
        },
      },
      r.is_group ? 'Quitter et supprimer' : 'Supprimer pour moi',
    ),
    el(
      'button',
      {
        className: 'alt',
        onclick: () => {
          close();
          archive(r, true);
        },
      },
      'Archiver plutôt',
    ),
    el('button', { className: 'alt', onclick: close }, 'Annuler'),
  );
}
// Appui long sur une conversation ; glisser vers la gauche pour archiver
function rowPress(r) {
  let t,
    x,
    y,
    h = false,
    dx = 0;
  const stop = () => clearTimeout(t),
    end = (e) => {
      stop();
      const b = e.currentTarget;
      b.classList.remove('sl');
      b.style.transform = '';
      if (dx < -85) {
        h = true;
        setTimeout(() => (h = false), 80);
        archive(r, true);
      }
      dx = 0;
    };
  return {
    onpointerdown: (e) => {
      h = false;
      dx = 0;
      x = e.clientX;
      y = e.clientY;
      stop();
      if (e.button === 0)
        t = setTimeout(() => {
          h = true;
          navigator.vibrate?.(10);
          rowMenu(r, y);
        }, 450);
    },
    onpointermove: (e) => {
      const a = e.clientX - x,
        b = Math.abs(e.clientY - y);
      if (Math.hypot(a, b) > 10) stop();
      if (e.pointerType === 'touch' && (dx || (a < -14 && b < 12))) {
        dx = Math.min(0, Math.max(a, -120));
        e.currentTarget.classList.add('sl');
        e.currentTarget.style.transform = `translateX(${dx}px)`;
      }
    },
    onpointerup: end,
    onpointercancel: (e) => {
      dx = 0;
      end(e);
    },
    onpointerleave: stop,
    oncontextmenu: (e) => {
      e.preventDefault();
      stop();
      if ($('cm').hidden) rowMenu(r, e.clientY);
    },
    onclick: () => {
      if (h) {
        h = false;
        return;
      }
      open(r.id);
    },
  };
}
function rowMenu(r, y) {
  const C = $('cm'),
    p = pins(),
    on = p.includes(r.id);
  let armed = false;
  const it = (i, t, f, red) =>
      el(
        'li',
        {},
        el(
          'button',
          {
            className: red ? 'err' : '',
            onclick: (e) => {
              if (armed || e.detail === 0) {
                uncm();
                f();
              }
            },
          },
          ico(i, 23),
          t,
        ),
      ),
    box = el(
      'div',
      { className: 'pm' },
      el(
        'ul',
        { className: 'gl' },
        it(PIN, on ? 'Détacher' : 'Épingler en haut', () => {
          try {
            localStorage.pins = JSON.stringify(on ? p.filter((i) => i !== r.id) : [...p, r.id]);
          } catch {}
          drawRooms();
        }),
        it(
          'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
          r.muted ? 'Réactiver le son' : 'Mettre en sourdine',
          () => api.mute(r.id, !r.muted).then(loadRooms).catch(oops),
        ),
        r.unread > 0 &&
          it('M4 12l5 5L20 6', 'Marquer comme lu', () => api.read(r.id).then(loadRooms).catch(oops)),
        it(I.nf, 'Infos', async () => {
          await open(r.id);
          $('title').click();
        }),
        el('hr'),
        it(ARC, 'Archiver', () => archive(r, true)),
        it(I.rm, 'Supprimer', () => delRoom(r), true),
      ),
    );
  C.className = '';
  C.onpointerdown = (e) => {
    armed = true;
    if (e.target === C || e.target === box) {
      e.preventDefault();
      C.onclick = () => {
        C.onclick = null;
        uncm();
      };
    }
  };
  C.replaceChildren(box);
  C.hidden = false;
  const L = $('list').getBoundingClientRect();
  box.style.left = L.left + 28 + 'px';
  box.style.top = Math.max(60, Math.min(y - 20, innerHeight - box.offsetHeight - 20)) + 'px';
}
const I = {
  al: 'M5 4h14v16H5zM9 4v16M12 9h4M12 13h4',
  eu: 'M12 21a9 9 0 100-18 9 9 0 000 18M15.500 9a4.500 4.500 0 100 6M7 11h6M7 13.500h5',
  ls: 'M4 6l1.500 1.500L8 5M4 13l1.500 1.500L8 12M11 6.500h9M11 13.500h9M4 19.500h1M11 19.500h9',
  gi: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-5 0-5-4-2.500-4S12 7 12 7c0 0 0-4 2.500-4S17 7 12 7',
  ev: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  lo: 'M12 21c5-5.500 7-8.500 7-11.500a7 7 0 10-14 0C5 12.500 7 15.500 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5',
  li: 'M10 14a4 4 0 005.700 0l3-3a4 4 0 00-5.700-5.700l-1 1M14 10a4 4 0 00-5.700 0l-3 3a4 4 0 005.700 5.700l1-1',
  po: 'M5 20V11M12 20V4M19 20v-6',
  ph: 'M3 8h4l2-3h6l2 3h4v12H3zM12 17a3.500 3.500 0 100-7 3.500 3.500 0 000 7',
  fi: 'M6 3h8l5 5v13H6zM14 3v5h5',
  at: 'M12 16a4 4 0 100-8 4 4 0 000 8M16 8v5a2.500 2.500 0 005 0v-1a9 9 0 10-3.500 7.100',
  tr: 'M4 5h9M8.500 3v2M11 5c-1 4-4 7-7 8M6 8c1 2 3 4 6 5M12 21l4.500-10L21 21M13.500 18h6',
  im: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01',
  ca: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  re: 'M10 6L4 12l6 6M4 12h9a7 7 0 017 7',
  fw: 'M14 6l6 6-6 6M20 12h-9a7 7 0 00-7 7',
  cp: 'M9 9h11v12H9zM5 15H4V3h11v2',
  ed: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  ai: 'M12 3v18M3 12h18M5.600 5.600l12.800 12.800M18.400 5.600L5.600 18.400',
  rm: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  mo: 'M5 12h.01M12 12h.01M19 12h.01',
  st: 'M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300-5.600-3.100-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z',
  wi: 'M3 5l5 14 4-11 4 11 5-14',
  nf: 'M12 11v6M12 7h.01M12 21a9 9 0 100-18 9 9 0 000 18',
};
const EMO =
  '😀 😂 🤣 😊 😍 😘 😎 🤔 🤗 😅 😇 🙄 😴 🥳 😮 😢 😭 😡 🤯 🥺 😉 👍 👎 👏 🙌 🙏 💪 👋 ❤️ 🧡 💛 💚 💙 💜 💔 🔥 ✨ 🎉 🎂 🎄 🎁 ⭐ ☀️ 🌧️ ❄️ 🍕 🧀 🍷 ☕ ⚽ ✅ ❌ ❓ 💯 🐶 🐱'.split(
    ' ',
  );
const uncm = () => {
  $('cm').onclick = null;
  $('cm').hidden = true;
  $('cm').replaceChildren();
};
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('cm').hidden) uncm();
  else if (!$('abm').hidden && $('mv').hidden && !$('dlg').open) unalbum();
});
function menu(m) {
  const src = document.querySelector(`#msgs [data-id="${m.id}"]`),
    C = $('cm');
  if (!src) return;
  src.style.transform = '';
  const R = src.getBoundingClientRect();
  const mineR = (m.reactions || []).find((x) => x.user_id === me)?.emoji;
  let armed = false; // le doigt encore posé ne doit rien déclencher
  const ok = (f) => (e) => {
      if (armed || e.detail === 0) {
        uncm();
        f();
      }
    },
    react = (e) =>
      api
        .react(m.id, e === mineR ? null : e)
        .then(loadMsgs)
        .catch(oops);
  const it = (i, t, f, red) =>
      el('li', {}, el('button', { className: red ? 'err' : '', onclick: ok(f) }, ico(I[i], 23), t)),
    aiRoom = !m.pv && api.tool && ai && rooms.find((r) => !r.is_group && r.reads[ai]);
  const ul = el(
    'ul',
    { className: 'gl' },
    it('re', 'Répondre', () => reply(m)),
    !m.polls && !m.expenses && !m.lock && it('fw', 'Transférer', () => forward(m)),
    m.body &&
      it('cp', 'Copier', () =>
        navigator.clipboard
          ?.writeText(m.body)
          .then(() => toast('Copié'))
          .catch(() => toast('Copie impossible')),
      ),
    m.body &&
      !m.polls &&
      !m.lock &&
      m.body.length < 60 &&
      it('wi', 'Wikipédia', () => wikiSearch(selClean(m.body.replace(/https?:\/\/\S+/g, ' ')).slice(0, 200))),
    api.keep &&
      !m.pv &&
      !m.expires_at &&
      it('al', m.keeps ? 'Retirer de l’album' : 'Garder dans l’album', () => {
        const was = !!m.keeps;
        return api
          .keep(m.id, !was)
          .then(() => {
            was ? toast('Retiré de l’album') : toast('Gardé dans l’album', 'Voir', () => albumUI(m.room_id));
            return loadMsgs();
          })
          .catch(oops);
      }),
    m.sender === me &&
      m.body &&
      !m.polls &&
      !m.expenses &&
      !m.lock &&
      Date.now() - new Date(m.created_at) < 15 * 6e4 &&
      it('ed', 'Modifier', () => {
        setCtx({ ed: true, m });
        $('txt').value = m.body;
        size();
        $('txt').focus();
      }),
    m.body &&
      aiRoom &&
      aiRoom.id !== m.room_id &&
      it('ai', 'Demander à Claude', async () => {
        const t = 'À propos de ce message : « ' + m.body.slice(0, 1500) + ' »\n';
        await open(aiRoom.id);
        $('txt').value = t;
        size();
        $('txt').focus();
      }),
    it('rm', 'Supprimer', () => erase(m), true),
    el('hr'),
    el(
      'li',
      {},
      el(
        'button',
        {
          onclick: (e) => {
            if (!armed && e.detail) return;
            ul.replaceChildren(
              it('st', m.star ? 'Retirer des importants' : 'Marquer important', () =>
                api.star(m.id, !m.star).then(loadMsgs).catch(oops),
              ),
              api.tool && !m.pv && m.body ? it('tr', 'Traduire', () => translate(m)) : '',
              api.tool && !m.pv && (m.image_path || /^(yt|sp)$/.test(linkOf(m.body || '')?.k))
                ? it('im', 'Lire l’image avec Claude', () => tool({ kind: 'photo', message: m.id }, 'Image'))
                : '',
              api.tool && !m.pv && (m.body || m.image_path)
                ? it('ca', 'Extraire les dates', () => dates(m))
                : '',
              it('nf', 'Infos', () => infos(m)),
            );
            place();
          },
        },
        ico(I.mo, 23),
        'Plus…',
      ),
    ),
  );
  const copy = src.cloneNode(true);
  copy.removeAttribute('data-id');
  copy.removeAttribute('tabindex');
  copy.classList.remove('pop', 'flash');
  copy.inert = true;
  const box = el(
    'div',
    {},
    el(
      'div',
      { className: 'eb gl' },
      ...['👍', '❤️', '😂', '😮', '😢', '🙏'].map((e) =>
        el(
          'button',
          { className: e === mineR ? 'on' : '', ariaLabel: 'Réagir ' + e, onclick: ok(() => react(e)) },
          e,
        ),
      ),
      el(
        'button',
        {
          ariaLabel: 'Autre emoji',
          onclick: ok(() =>
            show(
              el('h2', {}, 'Réagir'),
              el(
                'div',
                { className: 'grid' },
                ...EMO.map((e) =>
                  el(
                    'button',
                    {
                      ariaLabel: 'Réagir ' + e,
                      onclick: () => {
                        close();
                        react(e);
                      },
                    },
                    e,
                  ),
                ),
              ),
            ),
          ),
        },
        ico('M12 5v14M5 12h14', 24),
      ),
    ),
    copy,
    ul,
  );
  const place = () => {
    const safe = innerWidth < 761 ? 54 : 12,
      max = innerHeight - box.offsetHeight - 22;
    box.style.top = Math.max(safe, Math.min(R.top - 66, max)) + 'px';
  };
  C.className = m.sender === me ? 'r' : '';
  C.onpointerdown = (e) => {
    armed = true;
    if (e.target === C || e.target === box) {
      e.preventDefault();
      C.onclick = () => {
        C.onclick = null;
        uncm();
      };
    }
  };
  C.replaceChildren(box);
  C.hidden = false;
  if (innerWidth > 760) {
    const c = $('chat').getBoundingClientRect();
    box.style.left = c.left + 14 + 'px';
  }
  place();
  ul.querySelector('button').focus({ preventScroll: true });
}
// Sélection normale du téléphone dans une bulle, avec notre barre d'actions
let selM = null,
  selT = '',
  selLate = false,
  selTm;
const selClean = (t) =>
  t.replace(/\s+/g, ' ').replace(/^[\s«»“”"'’(\[.,;:!?…-]+|[\s«»“”"(\[\]),;:!?….-]+$/g, '');
const selNow = () => {
  const q = getSelection();
  if (!q || q.isCollapsed || !q.rangeCount) return null;
  const n = q.anchorNode,
    e = (n?.nodeType === 1 ? n : n?.parentElement)?.closest('#msgs [data-id]'),
    t = q.toString().trim();
  return e && t ? { m: msgs.find((x) => x.id === +e.dataset.id), t, q } : null;
};
function selOff(clear) {
  clearTimeout(selTm);
  if (clear) getSelection()?.removeAllRanges();
  $('selb').hidden = true;
  selM = null;
  if (selLate) {
    selLate = false;
    drawMsgs();
  }
}
function selPlace() {
  $('selcl').hidden = !api.tool || !!selM?.pv;
  const s = selNow(),
    B = $('selb');
  if (!s || !selM) return;
  const R = s.q.getRangeAt(0).getBoundingClientRect(),
    c = $('chat').getBoundingClientRect(),
    low = $('foot').getBoundingClientRect().top;
  B.hidden = false;
  const w = B.offsetWidth,
    h = B.offsetHeight;
  let y = R.bottom + 26;
  if (y + h > low - 6) y = R.top - h - 70 > 90 ? R.top - h - 70 : low - h - 8;
  B.style.top = Math.max(70, y) + 'px';
  B.style.left = Math.max(c.left + 8, Math.min(R.left + R.width / 2 - w / 2, c.right - w - 8)) + 'px';
}
document.addEventListener('selectionchange', () => {
  const s = selNow();
  clearTimeout(selTm);
  if (s?.m) {
    selM = s.m;
    selT = s.t;
    selTm = setTimeout(selPlace, $('selb').hidden ? 180 : 60);
  } else if (selM) selTm = setTimeout(() => selOff(), 260);
});
$('msgs').addEventListener(
  'scroll',
  () => {
    if (selM) selPlace();
  },
  { passive: true },
);
{
  const act = (t, f, l) =>
      el(
        'button',
        {
          ariaLabel: l || t,
          onclick: () => {
            const m = selM,
              v = selT;
            if (!m) return;
            selOff(true);
            f(m, v);
          },
        },
        t,
      ),
    B = $('selb');
  B.onpointerdown = (e) => e.preventDefault();
  B.append(
    act('Copier', (m, v) =>
      navigator.clipboard
        ?.writeText(v)
        .then(() => toast('Copié'))
        .catch(() => toast('Copie impossible')),
    ),
    act('Wikipédia', (m, v) => wikiSearch(selClean(v))),
    act(
      'Claude',
      async (m, v) => {
        const a = ai && rooms.find((r) => !r.is_group && r.reads[ai]);
        if (!a) return toast('Claude n’est pas dans vos contacts.');
        if (cur !== a.id) await open(a.id);
        $('txt').value = T('Dis-m’en plus sur « ' + selClean(v).slice(0, 1500) + ' »');
        size();
        $('txt').focus();
      },
      'Demander à Claude',
    ),
    act('Répondre', (m) => reply(m)),
    act('•••', (m) => menu(m), 'Autres actions'),
  );
  B.children[2].id = 'selcl';
}
function erase(m) {
  show(
    el('h2', {}, 'Supprimer ce message ?'),
    m.sender === me &&
      el(
        'button',
        {
          className: 'alt err',
          onclick: () => {
            close();
            api
              .del(m)
              .then(() => {
                msgs = msgs.filter((x) => x.id !== m.id);
                refresh();
              })
              .catch(oops);
          },
        },
        'Supprimer pour tous',
      ),
    el(
      'button',
      {
        className: 'alt err',
        onclick: () => {
          close();
          api
            .hide(m.id)
            .then(() => {
              msgs = msgs.filter((x) => x.id !== m.id);
              refresh();
            })
            .catch(oops);
        },
      },
      'Supprimer pour moi',
    ),
    el('button', { className: 'alt', onclick: close }, 'Annuler'),
  );
}
function infos(m) {
  const r = rooms.find((x) => x.id === m.room_id),
    l = Object.entries(r?.reads || {}).filter(([u]) => u !== m.sender && u !== me),
    lu = l.filter(([, t]) => new Date(t) >= new Date(m.created_at));
  show(
    el('h2', {}, 'Infos'),
    el(
      'p',
      { style: 'margin:0' },
      'Envoyé par ' +
        nm(m.sender) +
        ', ' +
        new Date(m.created_at).toLocaleString(LOC, { dateStyle: 'long', timeStyle: 'short' }),
    ),
    m.expires_at &&
      el(
        'p',
        { style: 'margin:0' },
        'Disparaît le ' +
          new Date(m.expires_at).toLocaleString(LOC, { dateStyle: 'long', timeStyle: 'short' }),
      ),
    m.sender === me &&
      el('div', { className: 'sec', style: 'margin-left:0' }, lu.length ? 'Vu par' : 'Pas encore vu'),
    ...(m.sender === me
      ? lu.map(([u]) => el('div', { className: 'ln' }, av(people[u] || '?', false, u), nm(u)))
      : []),
  );
}
