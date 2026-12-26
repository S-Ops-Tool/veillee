// ---------- Fichiers, photos, vocaux ----------
function media(u, k) {
  const V = $('mv'),
    bye = () => {
      V.hidden = true;
      V.replaceChildren();
    },
    x =
      k === 'image'
        ? el('img', { src: u, alt: 'Photo en grand', onclick: (e) => e.currentTarget.classList.toggle('z') })
        : el('video', { src: u, controls: true, playsInline: true, autoplay: true });
  V.replaceChildren(
    el(
      'nav',
      {},
      el('button', { className: 'ic', ariaLabel: 'Fermer', onclick: bye }, ico('M6 6l12 12M18 6L6 18')),
      el('a', { href: u, target: '_blank', rel: 'noopener' }, 'Ouvrir ou enregistrer'),
    ),
    el(
      'div',
      {
        className: 'bd',
        onclick: (e) => {
          if (e.target === e.currentTarget) bye();
        },
      },
      x,
    ),
  );
  V.hidden = false;
  V.querySelector('button').focus();
}
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('mv').hidden) $('mv').querySelector('button').click();
});
const PL = 'M8 5l11 7-11 7z',
  PA = 'M8 5v14M16 5v14';
function fileView(m) {
  const p = m.file_path,
    k = kind(m),
    get = (
      p.startsWith('essai')
        ? Promise.resolve(ready[p])
        : api.file(p, k === 'audio' || k === 'video' ? null : m.file_name || 'fichier')
    )
      .then((u) => (ready[p] = u))
      .catch(() => {});
  if (k === 'audio') {
    const a = ico(PL, 20),
      b = ico(PA, 20);
    a.classList.add('pp');
    b.classList.add('pa');
    const mu = avecMu(m),
      lit = el(
        'button',
        {
          className: 'au',
          'data-au': p,
          ariaLabel: 'Écouter le message vocal',
          onclick: (e) => {
            e.stopPropagation();
            play(p, mu);
          },
        },
        el('span', { className: 'pl' }, a, b),
        m.wave
          ? el(
              'span',
              {
                className: 'wv',
                onclick: (e) => {
                  if (on === p && isFinite(pl.duration)) {
                    e.stopPropagation();
                    const b = e.currentTarget.getBoundingClientRect();
                    pl.currentTime = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * pl.duration;
                    paint();
                  }
                },
              },
              ...[...m.wave].map((c) =>
                el('i', { style: 'height:' + Math.max(9, (parseInt(c, 36) / 35) * 100) + '%' }),
              ),
            )
          : el('span', { className: 'tr' }, el('i')),
        el('span', {}, (m.file_name || '').replace(' ♪', '')),
      );
    return mu ? el('div', { className: 'aum' }, lit, muBtn(p)) : lit;
  }
  if (k === 'video')
    return el(
      'button',
      {
        className: 'fi',
        onclick: (e) => {
          e.stopPropagation();
          if (ready[p]) media(ready[p], 'video');
        },
      },
      ico(PL, 30),
      el('span', {}, m.file_name || 'Vidéo'),
    );
  const a = el(
    'a',
    { className: 'fi', target: '_blank', rel: 'noopener' },
    ico('M6 3h8l5 5v13H6zM14 3v5h5', 30),
    el('span', {}, m.file_name || 'Fichier'),
  );
  get.then(() => {
    if (ready[p]) a.href = ready[p];
    if (m.pv) a.download = m.file_name || 'fichier';
  });
  return a;
}
const pl = new Audio();
let on = '';
const paint = () =>
  document.querySelectorAll('[data-au]').forEach((b) => {
    const it = b.dataset.au === on;
    b.classList.toggle('on', it && !pl.paused);
    const f = it && isFinite(pl.duration) && pl.duration ? pl.currentTime / pl.duration : 0,
      w = b.querySelectorAll('.wv i');
    if (w.length) w.forEach((x, i) => x.classList.toggle('p', i < f * w.length));
    else b.querySelector('.tr i').style.width = f * 100 + '%';
  });
['play', 'pause', 'timeupdate', 'ended'].forEach((e) => pl.addEventListener(e, paint));
// Vocal avec musique : la voix est envoyée seule, « ♪ » suit sa durée, et l'appareil qui écoute mélange les deux.
// Un seul son est lu : pas de réglage de volume impossible sur iPhone, et le fondu est dans le mélange.
const mixes = new Map(),
  noMu = new Set(),
  MUET = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA',
  avecMu = (m) => /♪/.test(m.file_name || '');
let musique,
  charge = '',
  mixing = '';
const sonDe = async (b) => new OfflineAudioContext(1, 1, 32000).decodeAudioData(b);
async function mixVoc(b) {
  musique ??= fetch('sons/piano-cordes.m4a')
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(Error('musique'))))
    .then(sonDe);
  musique.catch(() => (musique = null));
  const [v, u] = await Promise.all([sonDe(await b.arrayBuffer()), musique]),
    sr = v.duration > 150 ? 24000 : 32000,
    fin = v.duration + 2.6,
    o = new OfflineAudioContext(2, Math.ceil(fin * sr), sr),
    d = v.getChannelData(0),
    q = [];
  // Niveau de la voix : la moitié la plus forte, pour ignorer les silences
  for (let i = 0; i + 1600 <= d.length; i += 1600) {
    let s = 0;
    for (let j = i; j < i + 1600; j++) s += d[j] * d[j];
    q.push(s / 1600);
  }
  q.sort((x, y) => y - x);
  const h = q.slice(0, Math.ceil(q.length / 2)),
    n = Math.sqrt(h.reduce((x, y) => x + y, 0) / (h.length || 1)),
    g = Math.max(0.12, Math.min(1.1, (n * 0.17) / 0.09)),
    a = o.createBufferSource(),
    c = o.createBufferSource(),
    k = o.createGain();
  a.buffer = v;
  c.buffer = u;
  // Le fichier dure 64 s et son contenu se répète toutes les 60 s : boucle sans couture
  c.loop = true;
  c.loopStart = 1;
  c.loopEnd = 61;
  k.gain.setValueAtTime(0, 0);
  k.gain.linearRampToValueAtTime(g, Math.min(1.2, v.duration / 2));
  k.gain.setValueAtTime(g, v.duration);
  k.gain.linearRampToValueAtTime(g * 1.4, v.duration + 0.7);
  k.gain.linearRampToValueAtTime(0, fin);
  a.connect(o.destination);
  c.connect(k).connect(o.destination);
  a.start(0);
  c.start(0);
  const r = await o.startRendering(),
    L = r.getChannelData(0),
    R = r.getChannelData(1);
  let max = 0.98;
  for (let i = 0; i < L.length; i++) max = Math.max(max, Math.abs(L[i]), Math.abs(R[i]));
  const w = new DataView(new ArrayBuffer(44 + L.length * 4)),
    t = (i, s) => [...s].forEach((x, j) => w.setUint8(i + j, x.charCodeAt(0)));
  t(0, 'RIFF');
  w.setUint32(4, 36 + L.length * 4, true);
  t(8, 'WAVEfmt ');
  w.setUint32(16, 16, true);
  w.setUint16(20, 1, true);
  w.setUint16(22, 2, true);
  w.setUint32(24, sr, true);
  w.setUint32(28, sr * 4, true);
  w.setUint16(32, 4, true);
  w.setUint16(34, 16, true);
  t(36, 'data');
  w.setUint32(40, L.length * 4, true);
  for (let i = 0, j = 44; i < L.length; i++, j += 4) {
    w.setInt16(j, (L[i] / max) * 32111, true);
    w.setInt16(j + 2, (R[i] / max) * 32111, true);
  }
  return URL.createObjectURL(new Blob([w.buffer], { type: 'audio/wav' }));
}
async function play(p, mu) {
  if (mixing === p) return;
  if (on === p && !pl.paused) return pl.pause();
  if (!ready[p]) return;
  const avec = mu && !noMu.has(p),
    k = (avec ? '♪' : '') + p,
    at = on === p && !pl.ended && charge !== k ? pl.currentTime : 0;
  on = p;
  if (avec && !mixes.has(p)) {
    // Lancé pendant le toucher : l'iPhone autorise ensuite la lecture du mélange
    mixing = p;
    charge = '';
    pl.src = MUET;
    pl.play().catch(() => {});
    try {
      mixes.set(p, await mixVoc(await (await fetch(ready[p])).blob()));
      const [x] = mixes.keys();
      if (mixes.size > 6) {
        URL.revokeObjectURL(mixes.get(x));
        mixes.delete(x);
      }
    } catch (e) {
      console.warn(e); // la voix seule reste lisible
    }
    if (mixing === p) mixing = '';
    if (on !== p) return;
  }
  if (charge !== k) {
    charge = k;
    pl.src = (avec && mixes.get(p)) || ready[p];
    if (at) pl.currentTime = at;
  }
  pl.play().catch(
    (e) => /NotAllowed|Abort/.test(e.name) || toast('Ce vocal ne peut pas être lu sur cet appareil.'),
  );
}
const muBtn = (p) =>
  el(
    'button',
    {
      className: 'mu',
      ariaLabel: 'Musique de fond',
      ariaPressed: String(!noMu.has(p)),
      onclick: (e) => {
        e.stopPropagation();
        noMu.has(p) ? noMu.delete(p) : noMu.add(p);
        e.currentTarget.ariaPressed = String(!noMu.has(p));
        if (on === p && !pl.paused) {
          pl.pause();
          play(p, true);
        }
      },
    },
    '♪',
  );
let mr = null,
  rt0,
  ri,
  keep;
const len = () => {
  const s = Math.round((Date.now() - rt0) / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
async function waveOf(b) {
  try {
    const a = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await b.arrayBuffer()),
      d = a.getChannelData(0),
      n = Math.max(18, Math.min(44, Math.round(a.duration * 3))),
      k = Math.floor(d.length / n);
    if (k < 1) return null;
    const v = [];
    for (let i = 0; i < n; i++) {
      let q = 0;
      for (let j = i * k; j < (i + 1) * k; j++) q += d[j] * d[j];
      v.push(Math.sqrt(q / k));
    }
    const m = Math.max(...v, 0.004);
    return v.map((x) => Math.round(Math.pow(x / m, 0.7) * 35).toString(36)).join('');
  } catch (e) {
    console.error(e);
    return null;
  }
}
const recUI = (o) => {
  $('recmu').ariaPressed = 'false';
  $('rec').hidden = !o;
  $('comp').hidden = o || !cur;
};
$('mic').onclick = async () => {
  if (mr) return;
  let st;
  try {
    st = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    return toast('Autorisez le micro pour envoyer un vocal.');
  }
  const room = cur,
    type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg'].find((t) =>
      MediaRecorder.isTypeSupported(t),
    ),
    bits = [];
  pl.pause();
  mr = new MediaRecorder(st, type ? { mimeType: type, audioBitsPerSecond: 48000 } : {});
  keep = false;
  rt0 = Date.now();
  recUI(true);
  const tick = () => {
    $('rec').querySelector('span').textContent = len();
    if (Date.now() - rt0 > 3e5) {
      keep = true;
      mr?.stop();
    }
  };
  tick();
  ri = setInterval(tick, 500);
  mr.ondataavailable = (e) => e.data.size && bits.push(e.data);
  const toClaude = rooms.find((x) => x.id === room && !x.is_group && x.reads[ai]);
  mr.onstop = async () => {
    const d = len(),
      ms = Date.now() - rt0,
      t = (mr.mimeType || type || 'audio/mp4').split(';')[0];
    clearInterval(ri);
    st.getTracks().forEach((x) => x.stop());
    mr = null;
    const avec = $('recmu').ariaPressed === 'true';
    recUI(false);
    if (!keep) return;
    const how = keep;
    if (ms < 800 || !bits.length) return toast('Vocal trop court.');
    if (how === 'text') return dictate(room, new Blob(bits, { type: t }));
    try {
      const B = new Blob(bits, { type: t }),
        wave = await waveOf(B),
        mu = avec && (await ecouteMu(B, d, wave));
      if (mu === null) return;
      await post(room, {
        file_path: await api.put(room, B, t.includes('mp4') ? 'm4a' : t.split('/')[1]),
        file_name: d + (mu ? ' ♪' : ''),
        file_type: t,
        ...(wave ? { wave } : {}),
      });
      autoVoice(room, !!toClaude);
    } catch (e) {
      oops(e);
    }
  };
  mr.start(1000);
};
$('recmu').onclick = (e) => {
  const b = e.currentTarget;
  b.ariaPressed = String(b.ariaPressed !== 'true');
};
// Avant l'envoi : écouter la voix avec la musique. Rend true (avec), false (sans) ou null (abandon)
function ecouteMu(B, d, wave) {
  const p = 'essai' + Date.now();
  ready[p] = URL.createObjectURL(B);
  return new Promise((fin) => {
    const ouvrir = () => {
      let choix;
      const va = (x) => () => {
        choix = x;
        close();
      };
      show(
        el('h2', {}, 'Vocal en musique'),
        fileView({ file_path: p, file_name: d + ' ♪', file_type: B.type, wave }),
        el('button', { className: 'go', onclick: va(true) }, 'Envoyer'),
        el('button', { className: 'alt', onclick: va(false) }, 'Envoyer sans la musique'),
        el('button', { className: 'alt err', onclick: va(null) }, 'Supprimer'),
      );
      $('dlg').addEventListener(
        'close',
        () => {
          if (on === p) pl.pause();
          if (choix !== undefined) return fin(choix);
          // Fermé sans choisir : le vocal n'est pas perdu
          toast('Vocal non envoyé', 'Reprendre', ouvrir);
        },
        { once: true },
      );
    };
    ouvrir();
  });
}
$('recok').onclick = () => {
  keep = true;
  mr?.stop();
};
$('rectx').hidden = !window.Worker || !VOX;
$('rectx').onclick = () => {
  keep = 'text';
  mr?.stop();
};
$('recno').onclick = () => {
  keep = false;
  mr?.stop();
};
const jpeg = async (f, max, sq) => {
  const b = await createImageBitmap(f),
    z = Math.min(b.width, b.height),
    w = sq ? z : b.width,
    h = sq ? z : b.height,
    k = Math.min(1, max / Math.max(w, h)),
    c = el('canvas', { width: Math.round(w * k), height: Math.round(h * k) });
  c.getContext('2d').drawImage(b, (b.width - w) / 2, (b.height - h) / 2, w, h, 0, 0, c.width, c.height);
  return new Promise((y, n) => c.toBlob((x) => (x ? y(x) : n(Error('image'))), 'image/jpeg', 0.82));
};
