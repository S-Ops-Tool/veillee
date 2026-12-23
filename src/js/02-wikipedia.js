// ---------- Wikipédia ----------
const LANGS = {
  fr: 'Français',
  en: 'English',
  de: 'Deutsch',
  it: 'Italiano',
  es: 'Español',
  br: 'Brezhoneg',
};
let lang = 'fr';
try {
  lang = LANGS[localStorage.lang] ? localStorage.lang : 'fr';
} catch {}
const wurl = (w) =>
  `https://${LANGS[w.lang] ? w.lang : 'fr'}.wikipedia.org/wiki/${encodeURIComponent(String(w.title).replace(/ /g, '_'))}`;
const wimg = (w) =>
  typeof w.img === 'string' && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(w.img) ? w.img : null;
const SAMPLE = [
  {
    lang: 'fr',
    title: 'Aurore polaire',
    text: 'Une aurore polaire est un phénomène lumineux du ciel nocturne, visible surtout près des pôles. Elle apparaît quand des particules venues du Soleil rencontrent la haute atmosphère.',
  },
  {
    lang: 'fr',
    title: 'Raclette',
    text: 'La raclette est un plat d’origine valaisanne : du fromage fondu, raclé sur des pommes de terre.',
  },
  {
    lang: 'fr',
    title: 'Solstice',
    text: 'Un solstice est le moment de l’année où le Soleil atteint sa position la plus haute ou la plus basse dans le ciel, donnant le jour le plus long ou le plus court.',
  },
];
async function wq(l, p) {
  const u =
    `https://${l}.wikipedia.org/w/api.php?` +
    new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: 2,
      origin: '*',
      redirects: 1,
      prop: 'extracts|pageimages',
      exintro: 1,
      explaintext: 1,
      exlimit: 'max',
      piprop: 'thumbnail',
      pithumbsize: 640,
      pilimit: 'max',
      ...p,
    });
  const r = await fetch(u);
  if (!r.ok) throw Error('wiki ' + r.status);
  return ((await r.json()).query?.pages || [])
    .filter((x) => !x.missing)
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((x) => ({
      lang: l,
      title: x.title,
      text: (x.extract || '').slice(0, 900),
      img: x.thumbnail?.source || null,
    }));
}
const wsearch = (l, q) => wq(l, { generator: 'search', gsrsearch: q, gsrlimit: 8 });
function wikiSearch(q = '') {
  const room = cur,
    out = el('div'),
    inp = el('input', {
      type: 'search',
      value: q.slice(0, 200),
      placeholder: 'Sujet, lieu, personne…',
      ariaLabel: 'Sujet',
    });
  const sel = el(
    'select',
    { ariaLabel: 'Langue' },
    ...Object.entries(LANGS).map(([k, v]) => el('option', { value: k, selected: k === lang }, v)),
  );
  let n = 0,
    t;
  const run = async () => {
    const s = inp.value.trim(),
      k = ++n;
    if (!s) return out.replaceChildren();
    out.textContent = 'Recherche…';
    let r,
      note = '';
    try {
      r = await wsearch(lang, s);
    } catch (e) {
      if (!DEMO) {
        if (k === n) out.textContent = 'Wikipédia ne répond pas. Réessayez.';
        return;
      }
      r = SAMPLE;
      note = 'Wikipédia est inaccessible dans cet aperçu : voici des exemples.';
    }
    if (k !== n) return;
    out.replaceChildren(
      ...(note ? [el('p', {}, note)] : []),
      ...r.map((w) =>
        el(
          'button',
          { className: 'res', onclick: () => wikiOpen(w, room) },
          wimg(w) && el('img', { src: wimg(w), alt: '' }),
          el('span', {}, el('b', {}, w.title), el('small', {}, w.text)),
        ),
      ),
    );
    if (!r.length) out.textContent = 'Aucun article trouvé.';
  };
  inp.oninput = () => {
    clearTimeout(t);
    t = setTimeout(run, 350);
  };
  sel.onchange = () => {
    lang = sel.value;
    try {
      localStorage.lang = lang;
    } catch {}
    run();
  };
  show(el('h2', {}, 'Wikipédia'), inp, sel, out);
  inp.focus();
  if (q) run();
}
function wikiOpen(w, room) {
  show(
    el('h2', {}, brut(w.title)),
    wimg(w) && el('img', { id: 'pic', src: wimg(w), alt: '' }),
    el('p', { style: 'margin:0' }, w.text ? brut(w.text) : 'Pas de résumé disponible.'),
    el(
      'div',
      { className: 'flex' },
      room &&
        el(
          'button',
          {
            className: 'go',
            onclick: () => {
              close();
              post(room, { wiki: w });
            },
          },
          'Envoyer',
        ),
      el(
        'a',
        {
          className: 'alt',
          href: wurl(w),
          target: '_blank',
          rel: 'noopener',
          style: 'text-align:center;color:inherit',
        },
        'Article complet',
      ),
    ),
    el('small', {}, 'Source : Wikipédia, CC BY-SA 4.0'),
  );
}
// Un lien Wikipédia collé seul devient une fiche
async function wikiLink(s) {
  const m = s.match(/^https:\/\/(\w+)\.(?:m\.)?wikipedia\.org\/wiki\/([^?#\s]+)\S*$/);
  if (!m || !LANGS[m[1]]) return null;
  try {
    return (await wq(m[1], { titles: decodeURIComponent(m[2]) }))[0] || null;
  } catch {
    return null;
  }
}
