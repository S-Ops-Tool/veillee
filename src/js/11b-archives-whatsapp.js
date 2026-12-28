// Discussions WhatsApp importées. Tout reste sur cet appareil : rien n'est envoyé au serveur ni à Claude.
const waDb = (s, f, mode = 'readonly') =>
  new Promise((y, n) => {
    const o = indexedDB.open('communication-archives', 1);
    o.onupgradeneeded = () =>
      ['fiches', 'messages', 'fichiers'].forEach((x) => o.result.createObjectStore(x));
    o.onerror = () => n(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction(s, mode),
        q = f(...s.map((x) => t.objectStore(x)));
      t.oncomplete = () => {
        o.result.close();
        y(q?.result);
      };
      t.onerror = t.onabort = () => {
        o.result.close();
        n(t.error || Error('stockage'));
      };
    };
  });
const waList = async () =>
  (await waDb(['fiches'], (s) => s.getAll())).filter((a) => a.user === me).sort((x, y) => y.to - x.to);
// Nombre d'archives, pour la ligne en haut des Discussions
const waN = {};
async function waCompte() {
  if (!me || !window.indexedDB || !rooms.length) return;
  waN.n = 0;
  try {
    const L = await waList();
    // Archives importées avant la version 49 : rangées dans la conversation du même nom
    for (const a of L)
      if (a.room === undefined) {
        const r = waSalle(a.title);
        await waLier(a, r && !L.some((o) => o.room === r) ? r : null);
      }
    for (const a of L) if (a.room && !waJ[a.room] && rooms.some((r) => r.id === a.room)) await waJoindre(a);
    waN.n = L.filter((a) => !a.room).length;
    if (waN.n) drawRooms();
    if (cur && waJ[cur]) drawMsgs();
  } catch (e) {
    console.warn(e);
  }
}
const waRefaire = () => {
  waOubli();
  delete waN.n;
  drawRooms();
};
const waDel = (id) =>
  waDb(['fiches', 'messages', 'fichiers'], (...s) => s.forEach((x) => x.delete(id)), 'readwrite');
const waWipe = async () => {
  for (const a of await waList()) await waDel(a.id);
};
// Lecture d'un .zip sans bibliothèque : l'index d'abord, chaque fichier seulement quand on l'affiche
async function waZip(b) {
  const q = b.slice(Math.max(0, b.size - 65600)),
    v = new DataView(await q.arrayBuffer());
  let e = v.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('wa_format');
  const taille = v.getUint32(e + 12, true),
    deb = v.getUint32(e + 16, true);
  if (deb === 0xffffffff || v.getUint16(e + 10, true) === 0xffff) throw Error('wa_gros');
  const d = new DataView(await b.slice(deb, deb + taille).arrayBuffer()),
    L = {};
  for (let i = 0; i + 46 <= d.byteLength && d.getUint32(i, true) === 0x02014b50;) {
    const n = d.getUint16(i + 28, true),
      nom = new TextDecoder().decode(new Uint8Array(d.buffer, i + 46, n)).normalize();
    L[nom.split('/').pop()] = {
      z: d.getUint16(i + 10, true),
      c: d.getUint32(i + 20, true),
      t: d.getUint32(i + 24, true),
      o: d.getUint32(i + 42, true),
    };
    i += 46 + n + d.getUint16(i + 30, true) + d.getUint16(i + 32, true);
  }
  delete L[''];
  return L;
}
const WAT = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  opus: 'audio/ogg',
  ogg: 'audio/ogg',
  m4a: 'audio/mp4',
  mp3: 'audio/mpeg',
  aac: 'audio/aac',
  pdf: 'application/pdf',
};
const waType = (n) => WAT[n.split('.').pop().toLowerCase()] || 'application/octet-stream';
async function waOut(b, f, nom) {
  const h = new DataView(await b.slice(f.o, f.o + 30).arrayBuffer()),
    s = f.o + 30 + h.getUint16(26, true) + h.getUint16(28, true),
    r = b.slice(s, s + f.c);
  if (f.z === 0) return r.slice(0, r.size, waType(nom));
  if (f.z !== 8) throw Error('wa_format');
  return new Blob(
    [await new Response(r.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()],
    {
      type: waType(nom),
    },
  );
}
// Pièce jointe citée dans un message : iPhone « < pièce jointe : X.jpg > », Android « X.jpg (fichier joint) »
function waPiece(t, noms) {
  const j =
      /<[\s\u200e]*[^<>:\n]{2,40}:\s*([^<>\n]+?\.\w{2,5})[\s\u200e]*>/.exec(t) ||
      new RegExp('^' + WAM + '([^\\n]+?\\.\\w{2,5}) \\([^()\\n]{3,60}\\)').exec(t),
    n = j && j[1].trim().normalize();
  return n && Object.hasOwn(noms, n) ? [t.replace(j[0], '').trim(), n] : [t, null];
}
// Le texte de l'export : iPhone « [27.12.26, 08:03:12] Nom: … », Android « 27/12/2026, 08:03 - Nom: … »
const WAM = '[\\u200e\\u200f\\u202a-\\u202e\\ufeff]*',
  WAD =
    '(\\d{1,4})[./-](\\d{1,2})[./-](\\d{1,4})\\.?,?(?:\\s(?:à|um|at|às|alle|a las))?\\s+(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?\\s*([ap]\\.?\\s?m\\.?)?',
  WAI = new RegExp('^' + WAM + '\\[' + WAD + '\\]\\s?(.*)$', 'i'),
  WAA = new RegExp('^' + WAM + WAD + '\\s+[-–]\\s(.*)$', 'i');
function waParse(txt, noms = {}) {
  const lignes = txt.split(/\r?\n/),
    R = [WAI, WAA].find((r) => lignes.slice(0, 50).some((l) => r.test(l)));
  if (!R) throw Error('wa_format');
  const B = [];
  for (const l of lignes) {
    const m = R.exec(l);
    if (m) B.push({ d: m.slice(1, 8), x: m[8] });
    else if (B.length) B.at(-1).x += '\n' + l;
  }
  // Jour ou mois en premier : un nombre supérieur à 12 tranche, sinon l'ordre des messages
  const an = B.some((q) => q.d[0].length === 4),
    date = (q, us) => {
      let [a, b, c, h, mi, s, ap] = q.d;
      h = +h;
      if (ap) h = (h % 12) + (/^p/i.test(ap) ? 12 : 0);
      const [y, mo, j] = an ? [a, b, c] : us ? [c, a, b] : [c, b, a];
      return +new Date(+y < 100 ? 2000 + +y : +y, mo - 1, +j, h, +mi, +(s || 0));
    },
    recul = (us) => {
      let n = 0,
        p = 0;
      for (const q of B) {
        const t = date(q, us);
        if (t < p - 864e5) n++;
        p = t;
      }
      return n;
    };
  let us = false;
  if (!an) {
    if (B.some((q) => +q.d[0] > 12)) us = false;
    else if (B.some((q) => +q.d[1] > 12)) us = true;
    else {
      const a = recul(false),
        b = recul(true);
      us = a === b ? B.some((q) => q.d[6]) && /-US$/.test(navigator.language) : b < a;
    }
  }
  const qui = [],
    msgs = B.map((q) => {
      const i = q.x.match(/^([^\n]{1,80}?):(?: |$)([\s\S]*)$/),
        nom = i && i[1].replace(new RegExp(WAM, 'g'), '').replace(/^~\s*/, '').trim();
      let t = (i ? i[2] : q.x).trimEnd(),
        k = -1,
        f = null;
      if (nom) {
        k = qui.indexOf(nom);
        if (k < 0) k = qui.push(nom) - 1;
      }
      [t, f] = waPiece(t, noms);
      return { t: date(q, us), k, x: t, f };
    });
  // Sur iPhone, les annonces du groupe sont signées du nom du groupe et marquées d'un caractère invisible
  const p = msgs[0]?.k;
  if (p >= 0 && qui.length > 2 && msgs.every((m) => m.k !== p || (/^\u200e/.test(m.x) && !m.f)))
    msgs.forEach((m) => m.k === p && (m.k = -1));
  for (const m of msgs) m.x = m.x.replace(/[\u200e\u200f\u202a-\u202e]/g, '');
  return { msgs, qui };
}
const waTitre = (n) =>
  n
    .normalize()
    .replace(/\.(zip|txt)$/i, '')
    .replace(/\s*\(\d+\)$/, '')
    .replace(/^.*?WhatsApp.*?(?:\s[-–]\s|\s(?:with|avec|mit|con|com)\s)/i, '')
    .replace(/^_?chat$/i, '')
    .trim();
const waNorm = (t) =>
  t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const waJour = (t) => new Date(t).toLocaleDateString(LOC, { day: 'numeric', month: 'long', year: 'numeric' });
const waErr = (e) =>
  toast(
    e.message === 'wa_format'
      ? 'Ce fichier ne ressemble pas à un export WhatsApp.'
      : e.message === 'wa_gros'
        ? 'Ce fichier est trop gros. Refaites l’export sans les médias.'
        : e.name === 'QuotaExceededError'
          ? 'Pas assez de place sur cet appareil. Refaites l’export sans les médias.'
          : 'Ce fichier n’a pas pu être importé.',
  );
async function waLire(file) {
  const tete = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  let noms = {},
    txt = file;
  const zip = tete[0] === 0x50 && tete[1] === 0x4b;
  if (zip) {
    noms = await waZip(file);
    const L = Object.keys(noms).filter((n) => /\.txt$/i.test(n)),
      n = L.find((x) => x === '_chat.txt') || L.find((x) => /whatsapp/i.test(x)) || L[0];
    if (!n) throw Error('wa_format');
    if (noms[n].t > 8e7) throw Error('wa_gros');
    txt = await waOut(file, noms[n], n);
    delete noms[n];
  } else if (file.size > 8e7) throw Error('wa_gros');
  const r = waParse(await txt.text(), noms);
  if (!r.msgs.length) throw Error('wa_format');
  return { ...r, noms, zip: zip && Object.keys(noms).length > 0 };
}
async function waUI() {
  let L = [];
  try {
    L = await waList();
  } catch {
    return toast('Cet appareil ne permet pas de garder des archives.');
  }
  const i = el('input', {
    type: 'file',
    accept: '.zip,.txt,application/zip,text/plain',
    hidden: true,
    onchange: async () => {
      const f = i.files[0];
      if (!f) return;
      b.disabled = true;
      b.textContent = 'Lecture du fichier…';
      try {
        waConfirm(f, await waLire(f), L);
      } catch (e) {
        waErr(e);
        waUI();
      }
    },
  });
  const b = el('button', { className: 'go', onclick: () => i.click() }, 'Choisir le fichier exporté');
  show(
    el('h2', {}, 'Discussions WhatsApp'),
    ...L.map((a) =>
      el(
        'button',
        {
          className: 'ln',
          onclick: () => {
            close();
            waOpen(a).catch(() => toast('Cette archive ne peut pas être ouverte.'));
          },
        },
        av(a.title, true),
        el(
          'span',
          { style: 'flex:1;min-width:0' },
          brut(a.title),
          el('small', { style: 'display:block' }, a.n.toLocaleString(LOC) + ' messages'),
          a.room &&
            rooms.some((r) => r.id === a.room) &&
            el(
              'small',
              { style: 'display:block' },
              'Dans la conversation ',
              brut(rn(rooms.find((r) => r.id === a.room))),
            ),
        ),
      ),
    ),
    !L.length &&
      el(
        'p',
        { style: 'margin:0' },
        'Dans WhatsApp, ouvrez une discussion, touchez son nom, puis « Exporter la discussion » et « Enregistrer dans Fichiers ».',
      ),
    b,
    i,
    el(
      'small',
      {},
      'Les messages importés restent sur cet appareil. Personne d’autre ne les voit, Claude non plus. Ils ne sont pas dans la sauvegarde : gardez le fichier d’origine.',
    ),
  );
}
const waChoix = (id) =>
  el(
    'select',
    { ariaLabel: 'Afficher dans' },
    el('option', { value: '' }, 'Garder à part'),
    ...waSalles().map((r) => el('option', { value: r.id, selected: r.id === id }, brut(rn(r)))),
  );
function waConfirm(file, r, L) {
  const vus = r.qui.filter((_, k) => r.msgs.some((m) => m.k === k)),
    moi = waNorm(people[me] || ''),
    base = waTitre(file.name),
    memeNom = (x) => waNorm(x) === moi || waNorm(x).split(/\s/)[0] === moi.split(/\s/)[0],
    devine = vus.find(memeNom) || (vus.length === 2 && vus.includes(base) ? vus.find((x) => x !== base) : ''),
    titre = el('input', {
      maxLength: 80,
      ariaLabel: 'Nom de la discussion',
      value:
        base ||
        vus
          .filter((x) => x !== devine)
          .slice(0, 3)
          .join(', ') ||
        'WhatsApp',
    }),
    qui = el(
      'select',
      { ariaLabel: 'Votre nom dans cette discussion' },
      el('option', { value: '' }, 'Choisir'),
      ...vus.map((x) => el('option', { value: x, selected: x === devine }, brut(x))),
    ),
    de = r.msgs.reduce((x, m) => Math.min(x, m.t), Infinity),
    a = r.msgs.reduce((x, m) => Math.max(x, m.t), 0),
    dans = waChoix(waSalle(base || vus.find((x) => x !== devine) || '', true)),
    double = el('small', { hidden: true }, 'Remplace l’archive du même nom.'),
    voir = () => (double.hidden = !L.some((x) => x.title === titre.value.trim()));
  titre.oninput = voir;
  voir();
  show(
    el('h2', {}, 'Importer la discussion'),
    el(
      'p',
      { style: 'margin:0' },
      el('span', {}, r.msgs.length.toLocaleString(LOC) + ' messages'),
      brut(' · ' + waJour(de) + ' – ' + waJour(a)),
    ),
    el('label', { className: 'waf' }, el('span', {}, 'Nom de la discussion'), titre),
    double,
    el('label', { className: 'waf' }, el('span', {}, 'Votre nom dans cette discussion'), qui),
    el('label', { className: 'waf' }, el('span', {}, 'Afficher dans'), dans),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          if (!qui.value) return toast('Choisissez votre nom dans cette discussion.');
          const t = titre.value.trim() || 'WhatsApp',
            f = {
              id: crypto.randomUUID(),
              user: me,
              title: t,
              n: r.msgs.length,
              from: de,
              to: a,
              qui: r.qui,
              moi: r.qui.indexOf(qui.value),
              noms: r.zip ? r.noms : {},
            };
          e.currentTarget.disabled = true;
          try {
            navigator.storage?.persist?.().catch(() => {});
            await waDb(
              ['fiches', 'messages', 'fichiers'],
              (x, y, z) => {
                L.filter((o) => o.title === t).forEach((o) => [x, y, z].forEach((s) => s.delete(o.id)));
                x.put(f, f.id);
                y.put(r.msgs, f.id);
                if (r.zip) z.put(file, f.id);
              },
              'readwrite',
            );
            await waLier(f, dans.value);
            close();
            waOubli();
            if (f.room) {
              await waJoindre(f, r.msgs);
              delete waN.n;
              drawRooms();
              if (cur !== f.room) await open(f.room);
              else drawMsgs(true);
            } else {
              waRefaire();
              await waOpen(f);
            }
          } catch (x) {
            waErr(x);
            waUI();
          }
        },
      },
      'Importer',
    ),
  );
}
// Texte d'un message : liens cliquables, et une carte pour les sites connus.
// Les liens courts Google Maps ne sont pas dépliés : cela passerait par le serveur.
function waTexte(t) {
  const x = el('div', { className: 'x' }),
    cartes = [];
  let i = 0;
  const pose = (s) => s.trim() && x.append(brut(s));
  for (const m of t.matchAll(urlRe)) {
    const u = urlNet(m[0]),
      l = linkOf(u),
      s = l && l.k !== 'map' ? linkCard(l) : siteOf(u) && siteCard(siteOf(u));
    pose(t.slice(i, m.index));
    if (s) cartes.push(s);
    else
      x.append(
        el(
          'a',
          { href: u, target: '_blank', rel: 'noopener noreferrer' },
          brut(
            l
              ? '📍 Google Maps'
              : u.length > 60
                ? u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 42) + '…'
                : u,
          ),
        ),
      );
    i = m.index + u.length;
  }
  pose(t.slice(i));
  return [x.childNodes.length > 0 && x, ...cartes];
}
// WhatsApp exporte une photo HD deux fois : en qualité normale, puis en HD. On garde la plus nette.
// Rien n'est effacé : l'autre est seulement masquée, et uniquement si les deux images sont les mêmes.
async function waEmpreinte(b) {
  const im = await createImageBitmap(b),
    r = im.width / im.height,
    c = el('canvas', { width: 256, height: 256 }),
    g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, 256, 256);
  im.close();
  const d = g.getImageData(0, 0, 256, 256).data,
    v = new Float32Array(768);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++)
      for (let k = 0; k < 3; k++) v[((y >> 4) * 16 + (x >> 4)) * 3 + k] += d[(y * 256 + x) * 4 + k] / 256;
  return { r, v };
}
const waPareil = (a, b) => {
  if (Math.abs(a.r / b.r - 1) > 0.015) return false;
  let s = 0,
    max = 0;
  for (let i = 0; i < 768; i++) {
    const e = Math.abs(a.v[i] - b.v[i]);
    s += e;
    max = Math.max(max, e);
  }
  return s / 768 < 2.5 && max < 24;
};
// Taille d'une photo JPEG lue dans ses premiers octets, sans décoder l'image
async function waDim(b) {
  const v = new DataView(await b.slice(0, 262144).arrayBuffer());
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  for (let i = 2; i + 9 < v.byteLength;) {
    if (v.getUint8(i) !== 0xff) return null;
    const t = v.getUint8(i + 1);
    if (t >= 0xc0 && t <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(t)) {
      const x = [v.getUint16(i + 5), v.getUint16(i + 7)];
      return { g: Math.max(...x), r: Math.max(...x) / Math.min(...x) };
    }
    i += 2 + v.getUint16(i + 2);
  }
  return null;
}
async function waDoubles(a, M, Z, masquer, fini) {
  const V = new Map(),
    img = (m) => m.f && /^image\/(jpeg|png|webp)$/.test(waType(m.f)),
    emp = async (i) => {
      if (!V.has(i)) V.set(i, await waEmpreinte(await waOut(Z, a.noms[M[i].f], M[i].f)).catch(() => null));
      return V.get(i);
    },
    D = new Map(),
    dim = async (i) => {
      if (!D.has(i)) D.set(i, await waDim(await waOut(Z, a.noms[M[i].f], M[i].f)).catch(() => null));
      return D.get(i);
    };
  for (let i = M.length - 1; i > 0; i--) {
    if (!img(M[i]) || M[i].d) continue;
    for (let j = i - 1; j >= 0 && j > i - 40 && M[i].t - M[j].t <= 9e4; j--) {
      const x = M[i],
        y = M[j];
      if (fini()) return false;
      if (!img(y) || y.d || y.k !== x.k || y.x !== x.x) continue;
      // Décoder une photo HD coûte beaucoup de mémoire : seulement si les tailles laissent penser à un doublon
      const [X, Y] = [await dim(i), await dim(j)];
      if (X && Y && (Math.abs(X.r / Y.r - 1) > 0.015 || (X.g === Y.g && !x.x))) continue;
      await new Promise((y) => setTimeout(y, 60));
      const p = await emp(i),
        q = await emp(j);
      if (!p || !q || !waPareil(p, q)) continue;
      const k = a.noms[x.f].t >= a.noms[y.f].t ? j : i;
      M[k].d = 1;
      masquer(k);
      break;
    }
    if (V.size > 6) for (const k of V.keys()) if (k > i) V.delete(k);
  }
  return true;
}
// Dessine les messages d'une archive, seule ou fondue dans une conversation
function waVue(a, M, root, joint) {
  const urls = {};
  let Z;
  const zip = async () => (Z ??= await waDb(['fichiers'], (s) => s.get(a.id)));
  const prendre = async (n) => (urls[n] ??= URL.createObjectURL(await waOut(await zip(), a.noms[n], n)));
  const vue = new IntersectionObserver(
    (l) =>
      l.forEach((x) => {
        if (!x.isIntersecting) return;
        vue.unobserve(x.target);
        prendre(x.target.dataset.f)
          .then((u) => (x.target.src = u))
          .catch(() => x.target.replaceWith(brut(x.target.dataset.f)));
      }),
    { root: root(), rootMargin: '400px' },
  );
  const piece = (n) => {
    const t = waType(n).split('/')[0];
    if (t === 'image') {
      const i = el('img', { alt: 'Photo', onclick: () => i.src && media(i.src, 'image') });
      i.dataset.f = n;
      vue.observe(i);
      return i;
    }
    return el(
      'button',
      {
        className: 'fi',
        onclick: async (e) => {
          const b = e.currentTarget;
          try {
            const u = await prendre(n);
            if (t === 'video') media(u, 'video');
            else if (t === 'audio') {
              const s = el('audio', { controls: true, src: u });
              b.replaceWith(s);
              s.play().catch(() => {});
            } else el('a', { href: u, download: n }).click();
          } catch {
            toast('Ce fichier ne peut pas être ouvert.');
          }
        },
      },
      ico(t === 'video' || t === 'audio' ? PL : 'M6 3h8l5 5v13H6zM14 3v5h5', 26),
      el('span', {}, t === 'video' ? 'Vidéo' : t === 'audio' ? 'Vocal' : brut(n)),
    );
  };
  const heure = (t) => new Date(t).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }),
    jour = (i) => new Date(M[i].t).toDateString();
  const avant = (i) => {
    do i--;
    while (M[i]?.d);
    return i;
  };
  const bulle = (i) => {
    const m = M[i],
      p = M[avant(i)],
      out = [];
    if (!joint && (!p || jour(i) !== jour(i - 1))) out.push(el('p', { className: 'day' }, brut(waJour(m.t))));
    if (m.d) return out;
    if (m.k < 0) out.push(el('p', { className: 'day', 'data-i': i }, brut(m.x)));
    else {
      const b = el(
        'div',
        { className: (joint ? 'm end wam' : 'wam') + (m.k === a.moi ? ' me' : '') },
        m.k !== a.moi &&
          a.qui.length > 2 &&
          (!p || p.k !== m.k || out.length > 0) &&
          el('b', {}, brut(a.qui[m.k])),
        m.f && piece(m.f),
        ...(m.x && !(m.f && p?.f && !p.d && p.k === m.k && p.x === m.x && m.t - p.t < 9e4)
          ? waTexte(m.x)
          : []),
        joint
          ? el('div', { className: 't' }, brut('WhatsApp · ' + heure(m.t)))
          : el('small', {}, brut(heure(m.t))),
      );
      b.dataset.i = i;
      out.push(b);
    }
    return out;
  };
  return { bulle, vue, urls };
}
async function waTri(a, M, masquer, fini) {
  if (a.dbl || !Object.keys(a.noms).length) return;
  try {
    const Z = await waDb(['fichiers'], (s) => s.get(a.id));
    // Noté avant de commencer : si l'iPhone manque de mémoire et relance l'app, on ne recommence pas en boucle
    a.dbl = -1;
    await waDb(['fiches'], (s) => s.put(a, a.id), 'readwrite');
    a.dbl = (await waDoubles(a, M, Z, masquer, fini)) ? 1 : 0;
    await waDb(
      ['fiches', 'messages'],
      (x, y) => {
        x.put(a, a.id);
        y.put(M, a.id);
      },
      'readwrite',
    );
  } catch (e) {
    console.warn(e);
  }
}
async function waCharge(a) {
  const M = await waDb(['messages'], (s) => s.get(a.id));
  if (!M) throw Error('absente');
  // Archives importées avant la version 46 : retrouve leurs photos sans réimporter
  if (Object.keys(a.noms).length) for (const m of M) if (!m.f) [m.x, m.f] = waPiece(m.x, a.noms);
  return M;
}
// ---- Archive fondue dans une conversation, sur cet appareil seulement ----
const waJ = {}; // conversation -> { a, M, n, vue, noeuds }
const waSalles = () => rooms.filter((r) => !r.private && !r.gone && !(!r.is_group && bots.has(other(r))));
// Même nom ; « Anna Rossi » convient à « Anna » si une seule conversation correspond
function waSalle(titre, large) {
  const t = waNorm(titre).trim(),
    L = waSalles(),
    e = L.filter((r) => waNorm(rn(r)).trim() === t);
  if (e.length) return e.length === 1 ? e[0].id : null;
  const p = large ? L.filter((r) => !r.is_group && waNorm(rn(r)).split(/\s/)[0] === t.split(/\s/)[0]) : [];
  return p.length === 1 ? p[0].id : null;
}
async function waLier(a, room) {
  const L = await waList();
  // Une archive par conversation
  for (const o of L)
    if (room && o.room === room && o.id !== a.id)
      await waDb(['fiches'], (s) => s.put({ ...o, room: null }, o.id), 'readwrite');
  a.room = room || null;
  await waDb(['fiches'], (s) => s.put(a, a.id), 'readwrite');
}
async function waJoindre(a, M) {
  M ??= await waCharge(a);
  const J = { a, M, n: 150, noeuds: new Map(), ...waVue(a, M, () => $('msgs'), true) };
  waJ[a.room] = J;
  return J;
}
const waOubli = () => {
  for (const r in waJ) {
    waJ[r].vue.disconnect();
    Object.values(waJ[r].urls).forEach((u) => URL.revokeObjectURL(u));
    delete waJ[r];
  }
};
// Mélange les messages de la conversation (déjà dessinés) et ceux de l'archive, dans l'ordre des dates
function waMele(L, J) {
  const deb = more && L.length ? L[0].t : -Infinity,
    M = J.M;
  let i = M.length;
  while (i > 0 && M[i - 1].t >= deb) i--;
  const out = [];
  let k = 0;
  for (; i < M.length; i++) {
    if (M[i].d) continue;
    while (k < L.length && L[k].t < M[i].t) out.push(L[k++]);
    out.push({ t: M[i].t, wa: i });
  }
  out.push(...L.slice(k));
  J.total = out.length;
  J.rang = (i) => out.findIndex((q) => q.wa === i);
  J.reste = Math.max(0, out.length - J.n);
  const v = out.slice(J.reste);
  for (const q of v)
    if (q.wa !== undefined) {
      if (!J.noeuds.has(q.wa)) J.noeuds.set(q.wa, J.bulle(q.wa).at(-1));
      q.e = J.noeuds.get(q.wa);
    }
  return v;
}
let waAv = false;
async function waAvant() {
  const J = waJ[cur];
  if (!J || waAv) return;
  waAv = true;
  J.n += 100;
  try {
    if (J.reste > 0) drawMsgs();
    else if (more) await older();
  } finally {
    setTimeout(() => (waAv = false), 80);
  }
}
$('msgs').addEventListener(
  'scroll',
  () => {
    const J = waJ[cur];
    if (J && (J.reste > 0 || more) && $('msgs').scrollTop < 500 && !atEnd) waAvant();
  },
  { passive: true },
);
async function waAller(room, i) {
  if (cur !== room) await open(room);
  const J = waJ[room];
  if (!J) return;
  for (let k = 0; k < 15 && more && +new Date(msgs[0]?.created_at) > J.M[i].t; k++) await older();
  J.n = 1e9;
  drawMsgs();
  const e = J.noeuds.get(i);
  // Ne garde que le nécessaire autour du message trouvé
  J.n = J.total - J.rang(i) + 60;
  drawMsgs();
  atEnd = false;
  e?.scrollIntoView({ block: 'center' });
  e?.classList.add('flash');
}
function waTrouve(w) {
  const mots = w.map(waNorm).filter((x) => x.length > 1),
    R = [];
  if (!mots.length) return R;
  for (const room in waJ) {
    const { M } = waJ[room];
    for (let i = M.length - 1, n = 0; i >= 0 && n < 30; i--)
      if (!M[i].d && M[i].k >= 0 && M[i].x) {
        const t = waNorm(M[i].x);
        if (mots.every((q) => t.includes(q))) n = R.push({ room, i, t: M[i].t });
      }
  }
  return R.sort((x, y) => y.t - x.t).slice(0, 30);
}
async function waOpen(a) {
  const M = await waCharge(a);
  const V = $('abm'),
    bd = el('div', { className: 'bd wab', tabIndex: -1 }),
    PAS = 80;
  let de = 0,
    fin = 0,
    res = false,
    att;
  const { bulle, vue, urls } = waVue(a, M, () => bd);
  const suite = (x, y) => Array.from({ length: y - x }, (_, k) => bulle(x + k)).flat();
  const poser = (x, y) => {
    de = Math.max(0, x);
    fin = Math.min(M.length, y);
    res = false;
    bd.replaceChildren(...suite(de, fin));
  };
  const bas = () => {
    poser(M.length - PAS, M.length);
    bd.scrollTop = bd.scrollHeight;
  };
  bd.onscroll = () => {
    if (res) return;
    if (bd.scrollTop < 600 && de > 0) {
      const h = bd.scrollHeight,
        s = bd.scrollTop,
        x = Math.max(0, de - PAS);
      bd.prepend(...suite(x, de));
      de = x;
      bd.scrollTop = s + bd.scrollHeight - h;
    }
    if (bd.scrollHeight - bd.scrollTop - bd.clientHeight < 600 && fin < M.length) {
      const y = Math.min(M.length, fin + PAS);
      bd.append(...suite(fin, y));
      fin = y;
    }
  };
  const aller = (i) => {
    q.value = '';
    poser(i - 40, i + 60);
    const x = bd.querySelector(`[data-i="${i}"]`);
    x.scrollIntoView({ block: 'center' });
    x.classList.add('flash');
  };
  const chercher = () => {
    const mots = waNorm(q.value).split(/\s+/).filter(Boolean);
    if (!mots.length || mots.join('').length < 2) return res && bas();
    const R = [];
    let n = 0;
    for (let i = M.length - 1; i >= 0; i--) {
      if (M[i].d) continue;
      const t = waNorm((M[i].k < 0 ? '' : a.qui[M[i].k]) + ' ' + M[i].x);
      if (mots.every((w) => t.includes(w)) && ++n <= 100) R.push(i);
    }
    res = true;
    bd.replaceChildren(
      el(
        'p',
        { className: 'day' },
        n ? (n === 1 ? '1 résultat' : n.toLocaleString(LOC) + ' résultats') : 'Aucun résultat',
      ),
      ...R.map((i) => {
        const x = M[i].x,
          k = Math.max(0, waNorm(x).indexOf(mots[0]) - 40);
        return el(
          'button',
          { className: 'war', onclick: () => aller(i) },
          el('b', {}, brut(M[i].k < 0 ? '' : a.qui[M[i].k]), el('small', {}, brut(waJour(M[i].t)))),
          el('span', {}, brut((k ? '…' : '') + x.slice(k, k + 160))),
        );
      }),
    );
    bd.scrollTop = 0;
  };
  const q = el('input', {
    type: 'search',
    placeholder: 'Chercher dans cette discussion',
    ariaLabel: 'Chercher dans cette discussion',
    oninput: () => {
      clearTimeout(att);
      att = setTimeout(chercher, 200);
    },
  });
  V.ariaLabel = 'Discussion WhatsApp';
  V.replaceChildren(
    el(
      'nav',
      {},
      el(
        'button',
        {
          className: 'ic',
          ariaLabel: 'Retour',
          onclick: () => {
            unalbum();
            vue.disconnect();
            Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
          },
        },
        ico('M15 5l-7 7 7 7'),
      ),
      el(
        'div',
        { style: 'flex:1;min-width:0' },
        el('h2', { className: 'wat' }, brut(a.title)),
        el('small', {}, 'Sur cet appareil seulement'),
      ),
      el(
        'button',
        {
          className: 'ic',
          ariaLabel: 'Afficher dans une conversation',
          onclick: () => {
            const c = waChoix(a.room);
            show(
              el('h2', {}, 'Afficher dans une conversation'),
              el(
                'p',
                { style: 'margin:0' },
                'Les messages s’affichent dans la conversation, à leur date, sur cet appareil seulement.',
              ),
              c,
              el(
                'button',
                {
                  className: 'go',
                  onclick: async () => {
                    try {
                      await waLier(a, c.value);
                      close();
                      unalbum();
                      waRefaire();
                      if (c.value) await open(c.value);
                    } catch (e) {
                      oops(e);
                    }
                  },
                },
                'Valider',
              ),
            );
          },
        },
        ico('M4 5h16v11H9l-5 4zM8 9h8M8 12h5', 22),
      ),
      el(
        'button',
        {
          className: 'ic',
          ariaLabel: 'Supprimer cette archive',
          onclick: () =>
            show(
              el('h2', {}, 'Supprimer cette archive ?'),
              el(
                'p',
                { style: 'margin:0' },
                'Ses messages disparaissent de cet appareil. Rien ne change dans WhatsApp.',
              ),
              el(
                'button',
                {
                  className: 'go err',
                  onclick: async () => {
                    try {
                      await waDel(a.id);
                      close();
                      unalbum();
                      waRefaire();
                      toast('Archive supprimée');
                    } catch (e) {
                      oops(e);
                    }
                  },
                },
                'Supprimer',
              ),
              el('button', { className: 'alt', onclick: close }, 'Annuler'),
            ),
        },
        ico(I.rm, 22),
      ),
    ),
    el('div', { className: 'waq' }, q),
    bd,
  );
  V.hidden = false;
  bas();
  // Noté avant de commencer : si l'iPhone manque de mémoire et relance l'app, on ne recommence pas en boucle
  waTri(
    a,
    M,
    (i) => {
      const x = bd.querySelector(`.wam[data-i="${i}"]`);
      if (!x) return;
      const fond = bd.scrollHeight - bd.scrollTop - bd.clientHeight < 5,
        h = bd.scrollHeight,
        haut = x.getBoundingClientRect().bottom < bd.getBoundingClientRect().top + 40;
      x.remove();
      // La légende était peut-être portée par la photo masquée
      for (let j = i + 1; j < i + 6 && j < fin; j++) {
        const y = !M[j].d && M[j].f && bd.querySelector(`.wam[data-i="${j}"]`);
        if (y) y.replaceWith(bulle(j).at(-1));
      }
      if (fond) bd.scrollTop = bd.scrollHeight;
      else if (haut) bd.scrollTop -= h - bd.scrollHeight;
    },
    () => !bd.isConnected || V.hidden,
  );
}
