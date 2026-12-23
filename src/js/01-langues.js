// ---------- Langues ----------
// Le code est écrit en français ; langues/xx.json traduit ce qui s'affiche, jamais les messages (marqués « brut »)
const ULS = { fr: 'Français', en: 'English', de: 'Deutsch', it: 'Italiano', es: 'Español', pt: 'Português' },
  ulAuto = (() => {
    for (const l of navigator.languages || [navigator.language]) {
      const k = String(l).slice(0, 2);
      if (ULS[k]) return k;
    }
    return 'en';
  })(),
  ul = (() => {
    try {
      const k = localStorage.ul;
      return ULS[k] ? k : ulAuto;
    } catch {
      return ulAuto;
    }
  })(),
  LOC = ul === 'en' ? 'en-GB' : ul;
const brut = (t) => '\u2060' + t;
let lgE = null,
  lgP = [];
const lgC = new Map(),
  lgO = new WeakMap();
function T(t) {
  if (!lgE || typeof t !== 'string' || t[0] === '\u2060') return t;
  const k = t.trim();
  if (k.length < 2) return t;
  let v = lgC.get(k);
  if (v === undefined) {
    v = Object.hasOwn(lgE, k) ? lgE[k] : null;
    if (v === null)
      for (const [re, o] of lgP) {
        const m = k.match(re);
        if (m) {
          v = o.replace(/\{(\d)\}/g, (_, n) => {
            const g = m.groups['a' + n];
            return Object.hasOwn(lgE, g.trim()) ? lgE[g.trim()] : g;
          });
          break;
        }
      }
    if (lgC.size > 3000) lgC.clear();
    lgC.set(k, v);
  }
  return v === null ? t : t.replace(k, () => v);
}
function lgNode(n) {
  if (n.nodeType === 3) {
    if (
      lgO.get(n) === n.data ||
      n.parentElement?.closest('.sx,.res,.rs,.nt,.w b,.w span,script,style,textarea')
    )
      return;
    const v = T(n.data);
    if (v !== n.data) {
      lgO.set(n, v);
      n.data = v;
    }
  } else if (n.nodeType === 1) {
    for (const a of ['aria-label', 'placeholder', 'alt', 'title']) {
      const x = n.getAttribute(a);
      if (x) {
        const v = T(x);
        if (v !== x) n.setAttribute(a, v);
      }
    }
    for (const c of n.childNodes) lgNode(c);
  }
}
const lgReady = (async () => {
  document.documentElement.lang = ul;
  if (ul === 'fr') return;
  try {
    const d = await (await fetch('langues/' + ul + '.json')).json();
    lgP = d.p.map(([a, b, num]) => [
      new RegExp(
        '^' +
          a
            .replace(/[.*+?^$()|[\]\\]/g, '\\$&')
            .replace(/\{(\d)\}/g, num ? '(?<a$1>\\d+)' : '(?<a$1>[\\s\\S]+?)') +
          '$',
      ),
      b,
    ]);
    lgE = d.e;
    lgNode(document.body);
    new MutationObserver((l) => {
      for (const m of l)
        if (m.type === 'childList') m.addedNodes.forEach(lgNode);
        else lgNode(m.target);
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'placeholder', 'alt', 'title'],
    });
  } catch (e) {
    console.error(e);
  }
})();
// Langues de lecture des messages, et reconnaissance rapide par les petits mots
const RL = {
  fr: 'Français',
  en: 'English',
  de: 'Deutsch',
  it: 'Italiano',
  es: 'Español',
  pt: 'Português',
  br: 'Brezhoneg',
  nl: 'Nederlands',
  pl: 'Polski',
  ar: 'العربية',
  zh: '中文',
  vi: 'Tiếng Việt',
};
const LW = {
  fr: "je tu il est pas les une des que pour vous nous avec dans sur mais oui merci bonjour ça c’est c'est on et du au",
  en: 'i you the is not and are for with this that have was but yes thanks hello we to of it my your',
  de: 'ich du der die das ist nicht und ein eine für mit wir aber ja danke hallo zu den sie auch es noch',
  it: 'io tu il lo è non e una per con sono ma sì grazie ciao che di del della anche mi ti ci',
  es: 'yo tú el la los es no y una para con pero sí gracias hola que del por muy está me te',
  pt: 'eu você o os é não e uma para com mas sim obrigado olá que do da por muito está me',
  nl: 'ik je het een niet en van voor met maar ja bedankt hallo dat we zijn ook',
};
function guess(t) {
  const w =
    t
      .toLowerCase()
      .replace(/https?:\S+/g, '')
      .match(/[\p{L}’']+/gu) || [];
  if (w.length < 3) return '';
  const s = Object.entries(LW)
    .map(([l, x]) => {
      const h = new Set(x.split(' '));
      return [l, w.filter((k) => h.has(k)).length];
    })
    .sort((a, b) => b[1] - a[1]);
  return s[0][1] >= 2 && s[0][1] > s[1][1] ? s[0][0] : '';
}
const $ = (i) => document.getElementById(i),
  DEMO = !SUPABASE_URL || !SUPABASE_KEY;
// Tout texte passe par textContent : aucun HTML venant d'un message n'est interprété.
const el = (t, p = {}, ...k) => {
  const e = document.createElement(t);
  for (const a in p) a in e ? (e[a] = p[a]) : e.setAttribute(a, p[a]);
  e.append(...k.filter((x) => x != null && x !== false));
  return e;
};
const VOX =
  !/iPhone|iPad|iPod/.test(navigator.userAgent) &&
  !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) &&
  !!window.OfflineAudioContext;
let h0 = false,
  online = false,
  blocks = [],
  admin = false;
const pics = {},
  ready = {},
  drafts = {};
let bots = new Set(),
  out,
  ai,
  api,
  uname = '',
  me,
  ctx = null,
  people = {},
  rooms = [],
  cur = null,
  msgs = [],
  more = false;
const nm = (id) => (id === me ? T('Vous') : people[id] || T('Quelqu’un'));
const other = (r) => Object.keys(r.reads).find((i) => i !== me);
const rn = (r) => (r.is_group ? r.name : (r.private ? '🔒 ' : '') + nm(other(r)));
const hue = (s) => ([...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) * 137) % 360;
const av = (n, g, id, s = n.replace(/^🔒 /u, '')) =>
  el(
    'span',
    { className: 'av' + (g ? ' g' : ''), style: `background:hsl(${hue(s)} 48% 40%)`, ariaHidden: 'true' },
    s.slice(0, 1).toUpperCase(),
    pics[id] && el('img', { src: pics[id], alt: '' }),
  );
const ico = (d, z = 24) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg width="${z}" height="${z}" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  return t.content.firstChild;
}; // tracés fixes uniquement
const hm = (d) => new Date(d).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
const kind = (m) => (m.file_type || '').split('/')[0];
const sysT =
  /^(📹|📞|📍 Ma position|🚗|🚆|🚶|🚲|Bonjour .{1,40}, je suis Claude, une IA|Claude est activé pour votre compte)/;
const short = (t) =>
  t
    .replace(/https?:\/\/\S+/g, (u) =>
      /open\.spotify\.com/.test(u)
        ? '🎵 Lien Spotify'
        : /youtube\.com|youtu\.be/.test(u)
          ? '▶️ Vidéo YouTube'
          : /google\.[a-z.]+\/maps|maps\.(app\.goo\.gl|apple|google)/.test(u)
            ? t.trim() === u
              ? '📍 Carte'
              : ''
            : '🔗 ' + u.replace(/^https?:\/\/(www\.)?/, '').split(/[\/?#]/)[0],
    )
    .trim();
const sum = (m) =>
  !m
    ? 'Nouvelle conversation'
    : (m.body && (sysT.test(m.body) ? short(m.body) : brut(short(m.body)))) ||
      (m.wiki
        ? 'W ' + m.wiki.title
        : m.image_path
          ? '📷 Photo'
          : kind(m) === 'audio'
            ? '🎤 ' + (m.transcript || 'Vocal ' + (m.file_name || ''))
            : kind(m) === 'video'
              ? '🎬 Vidéo'
              : '📎 ' + (m.file_name || 'Fichier'));
const show = (...k) => {
  $('box').replaceChildren(...k.filter(Boolean));
  if (!$('dlg').open) $('dlg').showModal();
};
const close = () => $('dlg').close();
$('dlg').addEventListener('close', () => {
  if (!$('dlg').open) $('box').replaceChildren();
});
let tq;
const toast = (t, b, f) => {
  $('toast')?.remove();
  ($('dlg').open ? $('dlg') : document.body).append(
    el(
      'div',
      { id: 'toast', role: 'status' },
      t,
      b &&
        el(
          'button',
          {
            onclick: () => {
              $('toast')?.remove();
              f();
            },
          },
          b,
        ),
    ),
  );
  clearTimeout(tq);
  tq = setTimeout(() => $('toast')?.remove(), 4000);
};
const oops = (e) => {
  console.error(e);
  toast('Action impossible. Vérifiez votre connexion, puis réessayez.');
};
const when = (d) => {
  const x = new Date(d),
    n = new Date(),
    y = new Date();
  y.setDate(n.getDate() - 1);
  return x.toDateString() === n.toDateString()
    ? hm(d)
    : x.toDateString() === y.toDateString()
      ? 'hier'
      : x.toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
};
// Clavier du téléphone : la zone de saisie reste juste au-dessus
const vv = window.visualViewport,
  fit = () => {
    const k = innerHeight - vv.height > 120;
    document.documentElement.style.setProperty('--h', k ? vv.height + 'px' : '100dvh');
    document.body.classList.toggle('kb', k);
    if (k) scrollTo(0, 0);
    if (cur && atEnd) $('msgs').scrollTop = 1e9;
  };
let atEnd = true;
vv?.addEventListener('resize', fit);
$('dx').onclick = close;
$('dlg').onclick = (e) => {
  if (e.target === $('dlg')) close();
};
