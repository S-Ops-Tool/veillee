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
    get = api
      .file(p, k === 'audio' || k === 'video' ? null : m.file_name || 'fichier')
      .then((u) => (ready[p] = u))
      .catch(() => {});
  if (k === 'audio') {
    const a = ico(PL, 20),
      b = ico(PA, 20);
    a.classList.add('pp');
    b.classList.add('pa');
    return el(
      'button',
      {
        className: 'au',
        'data-au': p,
        ariaLabel: 'Écouter le message vocal',
        onclick: (e) => {
          e.stopPropagation();
          play(p);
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
      el('span', {}, m.file_name || ''),
    );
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
function play(p) {
  if (on === p && !pl.paused) return pl.pause();
  if (!ready[p]) return;
  if (on !== p) {
    on = p;
    pl.src = ready[p];
  }
  pl.play().catch(() => toast('Ce vocal ne peut pas être lu sur cet appareil.'));
}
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
    recUI(false);
    if (!keep) return;
    const how = keep;
    if (ms < 800 || !bits.length) return toast('Vocal trop court.');
    if (how === 'text') return dictate(room, new Blob(bits, { type: t }));
    try {
      const B = new Blob(bits, { type: t }),
        wave = await waveOf(B);
      await post(room, {
        file_path: await api.put(room, B, t.includes('mp4') ? 'm4a' : t.split('/')[1]),
        file_name: d,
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
