// ---------- Outils Claude : résultat visible par vous seul ----------
const TL = {
  fr: 'Français',
  it: 'Italiano',
  de: 'Deutsch',
  en: 'English',
  es: 'Español',
  pt: 'Português',
  br: 'Brezhoneg',
};
let tl = 'fr';
try {
  tl = TL[localStorage.tl] ? localStorage.tl : 'fr';
} catch {}
const toolErr = (d) =>
  toast(
    {
      nothing: 'Rien à traiter.',
      forbidden: 'Claude n’a pas accès à ce contenu.',
      no_photo: 'Photo introuvable.',
      ...AIERR,
    }[d?.error] || 'Claude ne répond pas. Réessayez dans un instant.',
  );
// Claude est coupé à l'inscription. Coupé, ses boutons disparaissent ; la personne peut le demander à l'administrateur.
let aiSt = { on: true, can_ask: false, asked: false, reqs: [] },
  aiFull = null;
async function aiState() {
  if (!api.myAi) return;
  let s;
  try {
    s = await api.myAi();
  } catch (e) {
    return console.error(e);
  }
  if (!s) return;
  aiFull ??= { tool: api.tool, outils: api.outils, find: api.find, ask: api.ask };
  const was = aiSt.on,
    n = JSON.stringify(s) !== JSON.stringify(aiSt);
  aiSt = s;
  for (const k in aiFull) api[k] = s.on ? aiFull[k] : undefined;
  if (!n) return;
  tips();
  if (tab === 'me') drawTab();
  if (cur && was !== s.on) {
    head();
    drawMsgs();
  }
}
function askAiUI() {
  if (aiSt.asked) return toast('Demande déjà envoyée. Claude vous écrira dès qu’il sera activé.');
  show(
    el('h2', {}, 'Demander l’accès à Claude'),
    el(
      'p',
      { style: 'margin:0' },
      'Claude est une IA. Il répond à vos questions, traduit les messages, lit les tickets de caisse et aide à écrire.',
    ),
    el(
      'p',
      { style: 'margin:0' },
      'La personne qui gère l’app reçoit votre demande avec votre prénom et active Claude pour vous. Elle voit ensuite combien de fois vous l’utilisez et le coût. Ce que vous confiez à Claude est envoyé à Anthropic.',
    ),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          e.target.disabled = true;
          try {
            await api.askAi();
            close();
            toast('Demande envoyée. Claude vous écrira dès qu’il sera activé.');
            aiState();
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Envoyer la demande',
    ),
    el('button', { className: 'alt', onclick: close }, 'Annuler'),
  );
}
async function run(q) {
  show(el('h2', {}, 'Claude'), el('p', { className: 'rs' }, T('Un instant…')));
  const box = $('box').firstChild;
  let d;
  try {
    d = await api.tool(q);
  } catch (e) {
    console.error(e);
  }
  if (!$('dlg').open || $('box').firstChild !== box) return null;
  if (!d || d.error) {
    close();
    toolErr(d);
    return null;
  }
  return d;
}
const copyB = (t) =>
  el(
    'button',
    {
      className: 'alt',
      onclick: () =>
        navigator.clipboard
          .writeText(t)
          .then(() => toast('Copié'))
          .catch(() => toast('Copie impossible')),
    },
    'Copier',
  );
const NOTE = 'Réponse de Claude, visible par vous seul. Elle peut contenir des erreurs.';
async function tool(q, title) {
  const d = await run({ lang: ul, ...q });
  if (d)
    show(el('h2', {}, title), el('p', { className: 'rs' }, d.text), copyB(d.text), el('small', {}, NOTE));
}
const langSel = (f) =>
  el(
    'select',
    {
      ariaLabel: 'Langue',
      onchange: (e) => {
        tl = e.target.value;
        try {
          localStorage.tl = tl;
        } catch {}
        f?.();
      },
    },
    ...Object.entries(TL).map(([k, v]) => el('option', { value: k, selected: k === tl }, v)),
  );
async function translate(m) {
  const d = await run({ kind: 'translate', message: m.id, lang: tl });
  if (d)
    show(
      el('h2', {}, 'Traduction'),
      langSel(() => translate(m)),
      el('p', { className: 'rs' }, d.text),
      copyB(d.text),
      el('small', {}, NOTE),
    );
}
function writeHelp() {
  const ta = el('textarea', {
    rows: 3,
    maxLength: 4000,
    value: $('txt').value,
    placeholder: 'Écrivez votre idée ou votre brouillon',
    ariaLabel: 'Brouillon',
    className: 'ta',
  });
  const go = async (tone) => {
    const src = ta.value.trim();
    if (!src) return ta.focus();
    $('txt').value = src;
    size();
    const d = await run({ kind: 'write', text: src, tone, lang: tl });
    if (!d) return;
    show(
      el('h2', {}, 'Proposition'),
      el('p', { className: 'rs' }, d.text),
      el(
        'button',
        {
          className: 'go',
          onclick: () => {
            close();
            $('txt').value = d.text;
            size();
            $('txt').focus();
          },
        },
        'Utiliser',
      ),
      el('button', { className: 'alt', onclick: writeHelp }, 'Autre proposition'),
      el('small', {}, NOTE),
    );
  };
  show(
    el('h2', {}, 'Aide à l’écriture'),
    ta,
    ...[
      ['fix', 'Corriger les fautes'],
      ['warm', 'Plus chaleureux'],
      ['short', 'Plus court'],
      ['calm', 'Plus diplomate'],
      ['formal', 'Plus formel'],
    ].map(([k, t]) => el('button', { className: 'alt', onclick: () => go(k) }, t)),
    el(
      'div',
      { className: 'flex' },
      langSel(),
      el('button', { className: 'alt', onclick: () => go('translate') }, 'Traduire'),
    ),
  );
}
$('wr').onclick = writeHelp;
// Dates vers l'agenda
const D0 = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/;
function span(e) {
  const a = String(e.start).match(D0);
  if (!a) return null;
  const day = !a[4],
    p = (m) => new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)),
    st = p(a),
    b = String(e.end || '').match(D0);
  let en = b ? p(b) : null;
  if (!en || en < st || (!day && +en === +st)) en = new Date(st);
  if (day) en.setDate(en.getDate() + 1);
  else if (+en === +st) en = new Date(+st + 36e5);
  const z = (n) => String(n).padStart(2, '0'),
    f = (d) =>
      d.getFullYear() +
      z(d.getMonth() + 1) +
      z(d.getDate()) +
      (day ? '' : 'T' + z(d.getHours()) + z(d.getMinutes()) + '00');
  return { day, st, a: f(st), b: f(en) };
}
const esc = (t) =>
  String(t || '')
    .replace(/[\\;,]/g, '\\$&')
    .replace(/\r?\n/g, '\\n');
const ics = (e) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Communication//FR',
    'BEGIN:VEVENT',
    'UID:' + crypto.randomUUID(),
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
    (e.s.day ? 'DTSTART;VALUE=DATE:' : 'DTSTART:') + e.s.a,
    (e.s.day ? 'DTEND;VALUE=DATE:' : 'DTEND:') + e.s.b,
    'SUMMARY:' + esc(e.title),
    e.place && 'LOCATION:' + esc(e.place),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:' + esc(e.title),
    'TRIGGER:-PT' + (e.s.day ? 15 : 1) + 'H',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .filter(Boolean)
    .join('\r\n');
function evCard(e) {
  e.s ??= span(e);
  const file = new File([ics(e)], 'rendez-vous.ics', { type: 'text/calendar' }),
    g =
      'https://calendar.google.com/calendar/render?' +
      new URLSearchParams({
        action: 'TEMPLATE',
        text: e.title,
        dates: e.s.a + '/' + e.s.b,
        ...(e.place ? { location: e.place } : {}),
      });
  return el(
    'div',
    { className: 'ev' },
    el('b', {}, String(e.title)),
    el(
      'span',
      {},
      e.s.st.toLocaleString(
        LOC,
        e.s.day ? { dateStyle: 'full' } : { dateStyle: 'full', timeStyle: 'short' },
      ) + (e.place ? ' · ' + e.place : ''),
    ),
    el(
      'div',
      { className: 'flex' },
      el(
        'button',
        {
          className: 'go',
          onclick: () => {
            if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file] }).catch(() => {});
            else {
              const a = el('a', { href: URL.createObjectURL(file), download: 'rendez-vous.ics' });
              a.click();
            }
          },
        },
        'Agenda',
      ),
      el('a', { className: 'alt', href: g, target: '_blank', rel: 'noopener' }, 'Google Agenda'),
    ),
  );
}
async function dates(m) {
  const d = await run({ kind: 'dates', message: m.id });
  if (!d) return;
  const L = (d.events || []).map((e) => ({ ...e, s: span(e) })).filter((e) => e.s && e.title);
  if (!L.length) {
    close();
    return toast('Aucune date trouvée dans ce message.');
  }
  show(
    el('h2', {}, L.length > 1 ? 'Dates trouvées' : 'Date trouvée'),
    ...L.map(evCard),
    el('small', {}, 'Vérifiez la date et l’heure avant d’enregistrer.'),
  );
}
// Panneau du bouton + : tout ce qu'on peut envoyer ou demander
function plus() {
  const r = rooms.find((x) => x.id === cur);
  if (!r) return;
  const C = $('cm');
  let armed = false;
  const it = (i, t, k, f) =>
    el(
      'button',
      {
        onclick: (e) => {
          if (armed || e.detail === 0 || e.pointerType !== 'touch') {
            uncm();
            f();
          }
        },
      },
      el('span', { style: '--k:' + k }, ico(I[i], 28)),
      t,
    );
  const pv = !!r.private,
    T = !!api.tool && !pv,
    grp = r.is_group && r.reads[ai],
    hum = r.is_group || !bots.has(other(r)),
    paste = () =>
      navigator.clipboard
        .readText()
        .then((t) => {
          if (!t.trim()) return toast('Rien à coller.');
          const x = $('txt');
          x.value = (x.value.trim() ? x.value.trim() + ' ' : '') + t.trim().slice(0, 3000);
          size();
          x.focus();
        })
        .catch(() => toast('Appuyez longuement dans le champ, puis « Coller ».'));
  const box = el(
    'div',
    { className: 'pg' },
    el('i'),
    el(
      'div',
      { className: 'gd' },
      it('im', 'Photos', '#1f6fd6', () => $('fimg').click()),
      it('ph', 'Caméra', '#5b6470', () => $('fcam').click()),
      hum && it('lo', 'Lieu', '#0e8a5f', placeUI),
      it('fi', 'Fichier', '#1583b0', () => $('file').click()),
      !pv && hum && api.event && it('ev', 'Événement', '#c2273a', eventUI),
      !pv && hum && api.poll && it('po', 'Sondage', '#b36b00', pollUI),
      navigator.clipboard?.readText && it('li', 'Lien', '#6b4fc4', paste),
      it('wi', 'Wikipédia', '#4a4f57', () => wikiSearch($('txt').value.trim())),
      T && it('ai', 'Rédiger avec Claude', '#a8481f', writeHelp),
      !pv && !T && aiSt.can_ask && it('ai', 'Demander Claude', '#a8481f', askAiUI),
      !pv && hum && api.addExp && it('eu', 'Frais', '#0e7a5f', () => fraisUI(r.id)),
      !pv && api.mkList && it('ls', 'Liste', '#1f6fd6', () => listUI(r.id)),
      r.is_group && api.mkDraw && it('gi', 'Tirage', '#c2273a', () => drawUI(r.id)),
      !pv && api.album && it('al', 'Album', '#6b4fc4', () => albumUI(r.id)),
      T && grp && it('ca', 'Résumé', '#a8481f', () => tool({ kind: 'summary', room: r.id }, 'Résumé')),
      T &&
        grp &&
        it('at', '@Claude', '#a8481f', () => {
          const t = $('txt');
          t.value = '@Claude ' + t.value;
          size();
          t.focus();
        }),
      T &&
        r.is_group &&
        !grp &&
        ai &&
        it('at', 'Inviter Claude', '#a8481f', () =>
          api
            .addm(r.id, [ai])
            .then(refresh)
            .then(() => toast('Claude a rejoint le groupe. Tout le monde le voit.'))
            .catch(oops),
        ),
    ),
  );
  C.className = '';
  C.onpointerdown = (e) => {
    armed = true;
    if (e.target === C) {
      e.preventDefault();
      C.onclick = () => {
        C.onclick = null;
        uncm();
      };
    }
  };
  C.replaceChildren(box);
  C.hidden = false;
  box.querySelector('button').focus({ preventScroll: true });
}
async function important() {
  try {
    const l = await api.stars();
    show(
      el('h2', {}, 'Messages importants'),
      ...(l.length
        ? l.map((m) =>
            el(
              'button',
              {
                className: 'ln',
                onclick: () => {
                  close();
                  jump(m.room_id, m.id);
                },
              },
              av(nm(m.sender), false, m.sender),
              el(
                'span',
                { style: 'flex:1;overflow:hidden' },
                el('b', { style: 'display:block;font-size:14px' }, nm(m.sender) + ' · ' + when(m.created_at)),
                sum(m).slice(0, 120),
              ),
            ),
          )
        : [el('p', { style: 'margin:0' }, 'Appui long sur un message, puis Plus… > Marquer important.')]),
    );
  } catch (e) {
    oops(e);
  }
}
