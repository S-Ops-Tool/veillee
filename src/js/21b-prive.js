// ---------- Conversations privées à deux : chiffrées sur le téléphone, illisibles pour le serveur ----------
// Clé d'une personne : paire ECDH P-256. La clé privée reste sur l'appareil ; une copie enfermée par le code de secours est gardée sur le serveur.
// Message : « e1:clé expéditeur:clé destinataire:base64(iv + AES-256-GCM) ». Le salon et l'expéditeur sont authentifiés avec le texte.
const PV_EC = { name: 'ECDH', namedCurve: 'P-256' },
  PV_AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ',
  pvTe = new TextEncoder(),
  pvSha = async (n, b) => new Uint8Array(await crypto.subtle.digest(n, b)),
  pvB64 = (u) => {
    let s = '';
    for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  pvKid = async (pub) => pvB64(await pvSha('SHA-256', raw(pub))).slice(0, 10),
  pvErr = (t) => Object.assign(Error(t), { pv: t });
// Petit rangement local (IndexedDB)
const pvDb = (f) =>
  new Promise((y, n) => {
    const o = indexedDB.open('communication-prive', 1);
    o.onupgradeneeded = () => o.result.createObjectStore('k');
    o.onerror = () => n(o.error);
    o.onsuccess = () => {
      const t = o.result.transaction('k', 'readwrite'),
        q = f(t.objectStore('k'));
      t.oncomplete = () => {
        o.result.close();
        y(q.result);
      };
      t.onerror = t.onabort = () => n(t.error);
    };
  });
const pvGet = (k) => pvDb((s) => s.get(k)),
  pvPut = (k, v) => pvDb((s) => s.put(v, k));
async function pvNewKey() {
  const k = await crypto.subtle.generateKey(PV_EC, true, ['deriveBits']),
    pub = pvB64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
  return {
    kid: await pvKid(pub),
    pub,
    sec: pvB64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', k.privateKey))),
  };
}
async function pvShared(sec, pub, room) {
  const a = await crypto.subtle.importKey('pkcs8', raw(sec), PV_EC, false, ['deriveBits']),
    b = await crypto.subtle.importKey('raw', raw(pub), PV_EC, false, []),
    bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: b }, a, 256),
    h = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: pvTe.encode(room), info: pvTe.encode('communication-prive-1') },
    h,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
async function pvEnc(key, data, aad) {
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, data)),
    o = new Uint8Array(12 + c.length);
  o.set(iv);
  o.set(c, 12);
  return o;
}
const pvDec = async (key, b, aad) =>
  new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: aad },
      key,
      b.subarray(12),
    ),
  );
const pvAad = (room, from) => pvTe.encode(room + '|' + from);
// Code de secours : 24 caractères tirés au hasard (120 bits), donc impossible à deviner pour le serveur
const pvCode = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => PV_AB[x & 31]).join(''),
  pvClean = (t) =>
    t
      .toUpperCase()
      .replace(/O/g, '0')
      .replace(/[IL]/g, '1')
      .replace(/[^0-9A-Z]/g, ''),
  pvShow = (c) => c.match(/.{4}/g).join('-');
async function pvBoxKey(code, uid) {
  const h = await crypto.subtle.importKey('raw', pvTe.encode(code), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: pvTe.encode(uid), info: pvTe.encode('communication-secours-1') },
    h,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}
const pvLock = async (sec, code, uid) =>
  pvB64(await pvEnc(await pvBoxKey(code, uid), raw(sec), pvTe.encode('secours')));
async function pvUnlock(box, pub, code, uid) {
  const sec = pvB64(await pvDec(await pvBoxKey(code, uid), raw(box), pvTe.encode('secours'))),
    k = await crypto.subtle.importKey('pkcs8', raw(sec), PV_EC, true, ['deriveBits']),
    j = await crypto.subtle.exportKey('jwk', k),
    p = raw(pub);
  if (j.x !== pvB64(p.slice(1, 33)) || j.y !== pvB64(p.slice(33))) throw Error('clé');
  return sec;
}
// État : mes clés sur cet appareil, ma clé sur le serveur, clés acceptées de mes contacts
const PV = {
  mine: {},
  srv: undefined,
  rooms: new Map(),
  keys: {},
  ok: {},
  sk: new Map(),
  seen: new Map(),
  files: {},
  urls: {},
};
let pvReady = null;
const pvInit = (again) =>
  (pvReady =
    (!again && pvReady) ||
    (async () => {
      PV.mine = (await pvGet('moi:' + me).catch(() => null)) || {};
      PV.srv = (await PV.api.myKey()) || null;
      PV.seen.clear();
    })().catch((e) => {
      pvReady = null;
      throw e;
    }));
const pvState = () => (PV.srv === null ? 'none' : PV.srv && PV.mine[PV.srv.kid] ? 'ok' : 'locked');
// Clés du salon. La première clé vue d'un contact est acceptée ; une clé différente ensuite doit être confirmée.
async function pvKeys(room, force) {
  const c = PV.keys[room];
  if (c && !force && Date.now() - c.at < 60e3) return c;
  const u = PV.rooms.get(room),
    l = [];
  for (const k of await PV.api.roomKeys(room)) if (k.kid === (await pvKid(k.pub))) l.push(k);
  const his = l.filter((k) => k.u === u),
    id = 'ok:' + me + ':' + u;
  let ok = PV.ok[u] || (await pvGet(id).catch(() => null));
  if (!ok && his.length) await pvPut(id, (ok = his.map((k) => k.pub)));
  PV.ok[u] = ok || null;
  const last = his.at(-1);
  return (PV.keys[room] = { at: Date.now(), his, last, fresh: !!last && !(ok || []).includes(last.pub) });
}
async function pvTrust(room) {
  const c = await pvKeys(room, true),
    u = PV.rooms.get(room);
  PV.ok[u] = c.his.map((k) => k.pub);
  await pvPut('ok:' + me + ':' + u, PV.ok[u]);
  PV.seen.clear();
  await pvKeys(room, true);
}
async function pvSk(room, kid, pub) {
  const i = room + kid + pub;
  if (!PV.sk.has(i)) PV.sk.set(i, await pvShared(PV.mine[kid].sec, pub, room));
  return PV.sk.get(i);
}
async function pvSeal(room, o) {
  await pvInit();
  if (pvState() !== 'ok') throw pvErr('Activez d’abord les conversations privées sur ce téléphone.');
  const c = await pvKeys(room);
  if (!c.last) throw pvErr('Votre contact doit d’abord ouvrir cette conversation.');
  if (c.fresh) throw pvErr('La clé de votre contact a changé. Vérifiez-la avant d’écrire.');
  const k = await pvSk(room, PV.srv.kid, c.last.pub),
    t = await pvEnc(k, pvTe.encode(JSON.stringify(o)), pvAad(room, me));
  return `e1:${PV.srv.kid}:${c.last.kid}:${pvB64(t)}`;
}
const PV_TXT = {
  'e0:new': '🔒 Conversation privée créée',
  'e0:ready': '🔒 Conversations privées activées',
  locked: '🔒 Message chiffré. Votre code de secours est nécessaire pour le lire.',
  fresh: '🔒 Message chiffré avec une nouvelle clé, à vérifier.',
  old: '🔒 Message illisible ici : il a été chiffré avec une autre clé.',
};
async function pvUnseal(room, from, body) {
  const [, a, b, t] = body.split(':'),
    mi = from === me,
    my = mi ? a : b,
    his = mi ? b : a;
  if (!PV.mine[my]) throw Error(PV.srv?.kid === my || pvState() === 'locked' ? 'locked' : 'old');
  let c = await pvKeys(room),
    k = c.his.find((x) => x.kid === his);
  if (!k) {
    c = await pvKeys(room, true);
    k = c.his.find((x) => x.kid === his);
  }
  if (!k) throw Error('old');
  if (!(PV.ok[PV.rooms.get(room)] || []).includes(k.pub)) throw Error('fresh');
  return JSON.parse(
    new TextDecoder().decode(await pvDec(await pvSk(room, my, k.pub), raw(t), pvAad(room, from))),
  );
}
async function pvOpen(m, list) {
  if (!m || !PV.rooms.has(m.room_id)) return m;
  if (!String(m.body || '').startsWith('e0:') && pvMaskOn() && (list === true || PVM.open !== m.room_id))
    return pvMasked(m);
  const n = { ...m, pv: true },
    b = String(m.body || ''),
    id = m.room_id + m.sender + b;
  if (b.startsWith('e0:')) return Object.assign(n, { body: T(PV_TXT[b] || '🔒'), lock: true });
  try {
    await pvInit();
    let p = PV.seen.get(id);
    if (!p) {
      p = await pvUnseal(m.room_id, m.sender, b);
      if (PV.seen.size > 3000) PV.seen.clear();
      PV.seen.set(id, p);
    }
    n.body = typeof p.b === 'string' ? p.b.slice(0, 4000) : null;
    n.wiki = p.w && typeof p.w === 'object' ? p.w : null;
    n.forwarded = !!p.fw;
    n.file_path = n.file_type = null;
    const f = p.f;
    if (f && m.file_path) {
      PV.files[m.file_path] = f;
      if (f.i) n.image_path = m.file_path;
      else
        Object.assign(n, {
          file_path: m.file_path,
          file_name: String(f.n || '').slice(0, 160),
          file_type: String(f.t || 'application/octet-stream'),
          wave: /^[0-9a-z]{8,80}$/.test(f.w || '') ? f.w : null,
        });
    }
  } catch (e) {
    n.body = T(PV_TXT[PV_TXT[e.message] ? e.message : 'old']);
    n.lock = true;
    n.file_path = null;
  }
  return n;
}
// Fichiers : chiffrés avec leur propre clé, envoyée dans le message
const PV_SAFE = /^(image\/(jpeg|png|gif|webp|heic)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/pdf)$/;
const pvFile = (p) =>
  (PV.urls[p] ??= (async () => {
    const f = PV.files[p],
      r = await fetch(await PV.api.file(p));
    if (!r.ok) throw Error('fichier');
    const k = await crypto.subtle.importKey('raw', raw(f.k), 'AES-GCM', false, ['decrypt']),
      d = await pvDec(k, new Uint8Array(await r.arrayBuffer()), pvTe.encode('fichier'));
    return URL.createObjectURL(new Blob([d], { type: PV_SAFE.test(f.t) ? f.t : 'application/octet-stream' }));
  })().catch((e) => {
    delete PV.urls[p];
    throw e;
  }));
const isPv = (r) => PV.rooms.has(r);
// Enveloppe l'accès aux données : le reste de l'app lit et écrit comme d'habitude
function prive(a) {
  if (!a.myKey || !window.crypto?.subtle || !window.indexedDB) return a;
  const o = (PV.api = { ...a });
  Object.assign(a, {
    rooms: async () => {
      const l = await o.rooms();
      PV.rooms = new Map(l.filter((r) => r.private).map((r) => [r.id, other(r)]));
      if (PV.rooms.size) pvInit().catch(() => {});
      return Promise.all(l.map(async (r) => (r.private ? { ...r, last: await pvOpen(r.last, true) } : r)));
    },
    msgs: async (r, b) => {
      const l = await o.msgs(r, b);
      if (!isPv(r)) return l;
      return Promise.all(
        l.map(async (m) => {
          const n = await pvOpen(m);
          if (m.quote) n.quote = await pvOpen(m.quote);
          return n;
        }),
      );
    },
    stars: async () => Promise.all((await o.stars()).map((m) => pvOpen(m, true))),
    send: async (r, m) => {
      if (!isPv(r)) return o.send(r, m);
      const p = {},
        row = {},
        at = m.image_path || m.file_path;
      if (m.body) p.b = m.body;
      if (m.wiki) p.w = m.wiki;
      if (m.forwarded) p.fw = 1;
      if (at) {
        const f = PV.files[at];
        if (!f) throw pvErr('Ce fichier n’a pas pu être chiffré.');
        p.f = { ...f, ...(m.image_path ? { i: 1 } : { n: m.file_name, t: m.file_type, w: m.wave }) };
        Object.assign(row, { file_path: at, file_type: 'application/octet-stream' });
      }
      if (m.reply_to) row.reply_to = m.reply_to;
      row.body = await pvSeal(r, p);
      return o.send(r, row);
    },
    edit: async (id, t) => o.edit(id, isPv(cur) ? await pvSeal(cur, { b: t }) : t),
    put: async (r, b, x) => {
      if (!isPv(r)) return o.put(r, b, x);
      const k = crypto.getRandomValues(new Uint8Array(32)),
        key = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt']),
        c = await pvEnc(key, new Uint8Array(await b.arrayBuffer()), pvTe.encode('fichier')),
        p = await o.put(r, new Blob([c], { type: 'application/octet-stream' }), 'bin');
      PV.files[p] = { k: pvB64(k), t: b.type || 'application/octet-stream' };
      return p;
    },
    upload: async (r, b) => (isPv(r) ? a.put(r, b, 'bin') : o.upload(r, b)),
    img: async (p) => (PV.files[p] ? pvFile(p) : o.img(p)),
    file: async (p, d) => (PV.files[p] ? pvFile(p) : o.file(p, d)),
  });
  // Appels : la mise en relation est chiffrée elle aussi, pour que personne ne puisse s'intercaler
  if (o.signal && o.pull) {
    a.signal = async (c, d) => o.signal(c, isPv(call?.room) ? { e: await pvSeal(call.room, d) } : d);
    a.pull = async (c, i) => {
      const [s, l] = await o.pull(c, i),
        r = call?.room;
      if (!isPv(r)) return [s, l];
      await pvInit();
      const k = [];
      for (const m of l)
        try {
          k.push({ ...m, data: await pvUnseal(r, m.sender, String(m.data?.e || '')) });
        } catch (e) {
          console.error(e);
          k.push({ ...m, data: {} });
        }
      return [s, k];
    };
  }
  if (o.bye)
    a.bye = async () => {
      await pvDb((s) => s.clear()).catch(() => {});
      return o.bye();
    };
  return a;
}
// ---------- Écrans ----------
const LOCK = 'M7 11h10v9H7zM9 11V8a3 3 0 016 0v3',
  pvP = (t) => el('p', { style: 'margin:0' }, t);
// Le code de secours est gardé sur cet appareil, à côté de la clé qu'il protège ; jamais sur le serveur
const pvCodeBox = (code) => [
  el(
    'div',
    { className: 'code', style: 'font-size:19px' },
    brut(pvShow(code).slice(0, 14)),
    el('br'),
    pvShow(code).slice(15),
  ),
  el(
    'button',
    {
      className: 'go',
      onclick: () =>
        navigator.clipboard
          .writeText(pvShow(code))
          .then(() => toast('Code copié'))
          .catch(() => toast('Copie impossible')),
    },
    'Copier le code',
  ),
];
const pvWhy = () =>
  pvP(
    'Il ouvre vos conversations privées sur un nouveau téléphone. Gardez-le aussi ailleurs, par exemple dans votre app Mots de passe : si ce téléphone est perdu, personne ne peut le retrouver.',
  );
// Crée la clé (ou seulement un nouveau code), l'enregistre, puis montre le code
async function pvActivate(again) {
  try {
    const k = again === 'code' ? { kid: PV.srv.kid, ...PV.mine[PV.srv.kid] } : await pvNewKey(),
      code = pvCode();
    await pvPut('moi:' + me, { ...PV.mine, [k.kid]: { pub: k.pub, sec: k.sec, code } });
    await PV.api.setKey(k.kid, k.pub, await pvLock(k.sec, code, me));
    navigator.storage?.persist?.().catch?.(() => {});
    PV.keys = {};
    await pvInit(true);
    refresh();
    pvBar();
    await new Promise((done) => {
      $('dlg').addEventListener('close', done, { once: true });
      show(
        el('h2', {}, 'Votre code de secours'),
        pvWhy(),
        ...pvCodeBox(code),
        el('button', { className: 'alt', onclick: close }, 'Continuer'),
        el('small', {}, 'Vous le retrouverez dans Réglages, « Conversations privées ».'),
      );
    });
    return true;
  } catch (e) {
    oops(e);
    return false;
  }
}
// Montre le code gardé ici, s'il ouvre toujours la clé (il a pu être remplacé depuis un autre appareil)
async function pvMyCode() {
  if (!(await pvMe({ strict: true }))) return;
  await pvInit(true);
  const c = PV.mine[PV.srv?.kid]?.code,
    ok = c && (await pvUnlock(PV.srv.box, PV.srv.pub, c, me).catch(() => null));
  show(
    el('h2', {}, 'Votre code de secours'),
    ok
      ? pvWhy()
      : pvP(
          'Votre code n’est pas enregistré sur ce téléphone. Vous pouvez en créer un nouveau : l’ancien ne servira plus, et vos messages restent lisibles.',
        ),
    ...(ok ? pvCodeBox(c) : []),
    el(
      'button',
      { className: ok ? 'alt' : 'go', onclick: () => pvActivate('code') },
      'Créer un nouveau code de secours',
    ),
  );
}
function pvEnter() {
  const i = el('input', {
    autocapitalize: 'characters',
    autocomplete: 'off',
    spellcheck: false,
    ariaLabel: 'Code de secours',
    placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
  });
  return new Promise((done) => {
    let good = false;
    $('dlg').addEventListener('close', () => done(good), { once: true });
    show(
      el('h2', {}, 'Code de secours'),
      pvP(
        'Saisissez les 24 caractères reçus à l’activation. Votre téléphone pourra alors lire vos conversations privées.',
      ),
      i,
      el(
        'button',
        {
          className: 'go',
          onclick: async (e) => {
            const c = pvClean(i.value);
            if (c.length !== 24) return toast('Le code contient 24 caractères.');
            e.target.disabled = true;
            let sec;
            try {
              sec = await pvUnlock(PV.srv.box, PV.srv.pub, c, me);
            } catch {
              e.target.disabled = false;
              return toast('Ce code n’est pas le bon.');
            }
            try {
              await pvPut('moi:' + me, { ...PV.mine, [PV.srv.kid]: { pub: PV.srv.pub, sec, code: c } });
              await pvInit(true);
              good = true;
              close();
              toast('Conversations privées ouvertes sur ce téléphone');
              refresh();
              pvBar();
            } catch (x) {
              e.target.disabled = false;
              oops(x);
            }
          },
        },
        'Ouvrir',
      ),
      el(
        'button',
        {
          className: 'alt err',
          onclick: () =>
            show(
              el('h2', {}, 'Repartir sans l’ancien code ?'),
              pvP(
                'Vos anciens messages privés resteront illisibles sur ce téléphone. Vos contacts verront que votre clé a changé et devront la vérifier.',
              ),
              el(
                'button',
                {
                  className: 'alt err',
                  onclick: () => {
                    close();
                    setTimeout(() => pvActivate().then(done), 30);
                  },
                },
                'Créer une nouvelle clé',
              ),
              el('button', { className: 'alt', onclick: close }, 'Annuler'),
            ),
        },
        'J’ai perdu mon code',
      ),
    );
  });
}
// Prépare ce téléphone ; répond vrai quand on peut continuer
async function pvEnsure() {
  await pvInit(true);
  const s = pvState();
  return s === 'ok' || (s === 'none' ? pvActivate() : pvEnter());
}
async function pvStart(u) {
  try {
    if (!(await pvEnsure())) return;
    const id = await api.mkPriv(u);
    close();
    await loadRooms();
    open(id);
  } catch (e) {
    /blocked/.test(e?.message) ? toast('Cette personne est bloquée.') : oops(e);
  }
}
function pvNew() {
  const l = contacts().filter((i) => !bots.has(i));
  if (!l.length) return toast('Invitez d’abord un proche.');
  show(
    el('h2', {}, 'Conversation privée'),
    pvP(
      'Seuls vos deux téléphones peuvent lire les messages, les photos et les vocaux. Claude, la traduction, la recherche et l’album n’y ont pas accès.',
    ),
    ...l.map((i) =>
      el('button', { className: 'ln', onclick: () => pvStart(i) }, av(people[i], false, i), people[i]),
    ),
  );
}
// Chiffres à comparer : identiques sur les deux téléphones si personne ne s'est intercalé
async function pvDigits(room) {
  const c = await pvKeys(room, true);
  if (!c.last || pvState() !== 'ok') return null;
  const h = await pvSha('SHA-512', pvTe.encode([PV.srv.pub, c.last.pub].sort().join('|')));
  return Array.from({ length: 6 }, (_, i) =>
    String(h.slice(i * 6, i * 6 + 6).reduce((a, x) => a * 256 + x, 0) % 1e5).padStart(5, '0'),
  ).join(' ');
}
async function pvCheck(r) {
  let d, c;
  try {
    await pvInit();
    d = await pvDigits(r.id);
    c = PV.keys[r.id];
  } catch (e) {
    return oops(e);
  }
  if (!d)
    return toast(
      'La vérification sera possible quand vous aurez tous les deux activé les conversations privées.',
    );
  const n = nm(other(r));
  show(
    el('h2', {}, 'Vérifier le chiffrement'),
    c.fresh &&
      pvP(
        'La clé de votre contact a changé. C’est normal après la perte de son code de secours. Sinon, quelqu’un essaie peut-être de se faire passer pour cette personne.',
      ),
    pvP(
      'Comparez ces chiffres avec ' +
        n +
        ', de vive voix ou côte à côte. S’ils sont identiques, personne ne s’est glissé entre vous.',
    ),
    el('div', { className: 'code', style: 'font-size:20px;line-height:1.6' }, d),
    c.fresh &&
      el(
        'button',
        {
          className: 'go',
          onclick: async () => {
            try {
              await pvTrust(r.id);
              close();
              await loadMsgs();
              await loadRooms();
              pvBar();
            } catch (e) {
              oops(e);
            }
          },
        },
        'Les chiffres sont identiques',
      ),
    el('button', { className: c.fresh ? 'alt' : 'go', onclick: close }, c.fresh ? 'Plus tard' : 'Fermer'),
  );
}
function pvSettings() {
  pvInit(true)
    .then(() => {
      const s = pvState();
      show(
        el('h2', {}, 'Conversations privées'),
        pvP(
          'Chiffrées de bout en bout, à deux. Le serveur voit encore qui écrit à qui, quand, et les réactions, mais aucun contenu.',
        ),
        s === 'ok' && pvP('✓ Activées sur ce téléphone'),
        s === 'none' && el('button', { className: 'go', onclick: () => pvActivate() }, 'Activer'),
        s === 'locked' &&
          el('button', { className: 'go', onclick: () => pvEnter() }, 'Saisir mon code de secours'),
        s === 'ok' &&
          pvP(
            'Chez vous comme chez votre contact, elles s’ouvrent par le visage, l’empreinte ou le code du téléphone, une fois toutes les dix minutes au plus, et se masquent quand vous quittez l’app. Pendant la lecture, une IA installée sur le téléphone peut encore voir l’écran.',
          ),
        s === 'ok' && el('button', { className: 'go', onclick: pvNew }, 'Nouvelle conversation privée'),
        s === 'ok' &&
          el(
            'button',
            { className: 'alt', onclick: () => pvMyCode().catch(oops) },
            'Voir mon code de secours',
          ),
      );
    })
    .catch(oops);
}
// Bandeau au-dessus du champ quand on ne peut pas encore écrire
async function pvBar() {
  const r = rooms.find((x) => x.id === cur),
    C = $('chat'),
    on = !!r?.private;
  C.classList.toggle('pv', on);
  if (!on) {
    C.classList.remove('pvoff');
    $('pvb').hidden = true;
    return;
  }
  let t = '',
    b = '',
    f;
  try {
    await pvInit();
    const s = pvState(),
      c = await pvKeys(r.id, !PV.keys[r.id]?.last),
      n = nm(other(r));
    if (s === 'none') {
      t = 'Activez les conversations privées sur ce téléphone pour lire et écrire ici.';
      b = 'Activer';
      f = () => pvActivate();
    } else if (s === 'locked') {
      t = 'Ce téléphone ne connaît pas encore votre clé.';
      b = 'Saisir mon code de secours';
      f = () => pvEnter();
    } else if (pvHid(r.id)) {
      t = 'Messages masqués.';
      b = 'Afficher';
      f = () => pvReveal();
    } else if (!c.last) t = n + ' doit ouvrir cette conversation et l’activer. Vous pourrez ensuite écrire.';
    else if (c.fresh) {
      t = 'La clé de votre contact a changé.';
      b = 'Vérifier';
      f = () => pvCheck(r);
    }
  } catch (e) {
    console.error(e);
    t = 'Impossible de vérifier les clés. Vérifiez votre connexion.';
    b = 'Réessayer';
    f = pvBar;
  }
  if (cur !== r.id) return;
  C.classList.toggle('pvoff', !!t);
  $('pvb').hidden = !t;
  $('pvb').replaceChildren(
    el('span', {}, t),
    ...(b ? [el('button', { className: 'go', onclick: f }, b)] : []),
  );
}
