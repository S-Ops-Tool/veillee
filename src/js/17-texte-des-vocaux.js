// ---------- Texte des vocaux, écrit par le téléphone lui-même ----------
const VL = {
  fr: ['Français', 'french'],
  it: ['Italiano', 'italian'],
  de: ['Deutsch', 'german'],
  en: ['English', 'english'],
  es: ['Español', 'spanish'],
  pt: ['Português', 'portuguese'],
};
const conf = (k, d) => {
    try {
      return localStorage[k] ?? d;
    } catch {
      return d;
    }
  },
  setConf = (k, v) => {
    try {
      localStorage[k] = v;
    } catch {}
  };
let vw = null,
  vn = 0;
const vq = {},
  vtx = {},
  vbusy = {};
let vload = null;
const vfail = (t) => {
  for (const k in vq) {
    vq[k][1](Error(t));
    delete vq[k];
  }
  vw?.terminate();
  vw = null;
};
function worker() {
  if (vw) return vw;
  vw = new Worker('voix.js', { type: 'module' });
  vw.onerror = (e) => {
    e.preventDefault?.();
    vfail(e.message || 'worker');
  };
  vw.onmessage = ({ data: d }) => {
    if (d.load !== undefined) {
      vload = d.load;
      const e = $('vp');
      if (e)
        e.textContent = d.load < 1 ? 'Téléchargement : ' + Math.round(d.load * 100) + ' %' : 'Préparation…';
      return;
    }
    if (d.start) {
      vload = 1;
      const e = $('vp');
      if (e) e.textContent = 'Transcription en cours…';
      return;
    }
    const q = vq[d.id];
    if (q) {
      delete vq[d.id];
      d.error ? q[1](Error(d.error)) : q[0](d.text);
    }
  };
  return vw;
}
const speech = async (m, lang) => speechOf(await (await fetch(await api.file(m.file_path))).blob(), lang);
const vlang = () => (VL[conf('vl', ul)] ? conf('vl', ul) : 'fr');
// Accord avant le premier téléchargement
const voiceOK = (why) =>
  flag('vok')
    ? Promise.resolve(true)
    : new Promise((y) => {
        let ok = false;
        const s = el(
          'select',
          { onchange: (e) => setConf('vl', e.target.value) },
          ...Object.entries(VL).map(([k, v]) => el('option', { value: k, selected: k === vlang() }, v[0])),
        );
        show(
          el('h2', {}, 'Écrire ce que vous dites'),
          el('p', { style: 'margin:0' }, why),
          el('label', {}, 'Langue parlée', s),
          el(
            'p',
            { style: 'margin:0' },
            'La première fois, le téléphone télécharge environ 80 Mo, de préférence en Wi-Fi. Votre voix est traitée sur l’appareil.',
          ),
          el(
            'button',
            {
              className: 'go',
              onclick: () => {
                ok = true;
                close();
              },
            },
            'Télécharger et continuer',
          ),
          el('button', { className: 'alt', onclick: close }, 'Pas maintenant'),
        );
        $('dlg').addEventListener('close', () => y(ok), { once: true });
      });
async function dictate(room, blob) {
  if (!(await voiceOK('Votre message vocal devient un message écrit, que vous relisez avant de l’envoyer.')))
    return;
  const T = $('typing');
  if (cur === room) T.textContent = flag('vok') ? 'Écriture en cours…' : 'Téléchargement, puis écriture…';
  try {
    const t = await speechOf(blob, vlang());
    mark('vok');
    if (!t) return toast('Aucune parole reconnue.');
    if (cur === room) {
      const x = $('txt');
      x.value = (x.value.trim() ? x.value.trim() + ' ' : '') + t;
      size();
      x.focus();
      toast('Relisez, puis envoyez.');
    } else drafts[room] = ((drafts[room] || '') + ' ' + t).trim();
  } catch (e) {
    console.error(e);
    toast('L’écriture a échoué. Vérifiez votre connexion, puis réessayez.');
  } finally {
    if (cur === room) T.textContent = '';
  }
}
async function speechOf(blob, lang) {
  const b = await blob.arrayBuffer(),
    a = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(b),
    n = a.numberOfChannels,
    pcm = a.getChannelData(0).slice();
  for (let c = 1; c < n; c++) {
    const x = a.getChannelData(c);
    for (let i = 0; i < pcm.length; i++) pcm[i] += x[i];
  }
  if (n > 1) for (let i = 0; i < pcm.length; i++) pcm[i] /= n;
  const id = ++vn;
  return new Promise((y, z) => {
    vq[id] = [y, z];
    worker().postMessage({ id, pcm, lang: VL[lang][1] }, [pcm.buffer]);
  });
}
function voiceText(m) {
  const t = m.transcript || vtx[m.id],
    go = (e) => {
      e.stopPropagation();
      voiceUI(m);
    };
  if (!window.Worker || !VOX) return t ? el('p', { className: 'tx' }, t) : '';
  return t
    ? el(
        'div',
        {},
        el('p', { className: 'tx' }, t),
        el(
          'button',
          { className: 'tb', onclick: go },
          m.sender === me ? 'Corriger' : 'Transcription auto · refaire',
        ),
      )
    : el(
        'button',
        { className: 'tb vt', onclick: go },
        el('b', {}, 'Aa'),
        vbusy[m.id] ? 'Écriture en cours…' : 'Écrire le texte',
      );
}
async function voiceRun(m, lang) {
  if (vbusy[m.id]) return vbusy[m.id];
  const p = (vbusy[m.id] = speech(m, lang));
  drawMsgs();
  try {
    return await p;
  } finally {
    delete vbusy[m.id];
    if (cur === m.room_id) drawMsgs();
  }
}
function voiceUI(m) {
  const mine = m.sender === me;
  let lang = VL[conf('vl', 'fr')] ? conf('vl', 'fr') : 'fr';
  const ta = el('textarea', {
      className: 'ta',
      rows: 5,
      maxLength: 8000,
      value: m.transcript || vtx[m.id] || '',
      readOnly: !mine,
      ariaLabel: 'Texte du vocal',
      hidden: !(m.transcript || vtx[m.id]),
    }),
    st = el('p', { id: 'vp', style: 'margin:0', role: 'status' });
  const save = el(
    'button',
    {
      className: 'go',
      hidden: !mine || ta.hidden,
      onclick: async () => {
        try {
          await api.say2(m.id, ta.value);
          close();
          await loadMsgs();
          ask(m.room_id);
          toast('Texte ajouté au vocal');
        } catch (e) {
          oops(e);
        }
      },
    },
    'Enregistrer dans le message',
  );
  const run = el(
    'button',
    {
      className: ta.hidden ? 'go' : 'alt',
      onclick: async () => {
        run.disabled = true;
        st.textContent = flag('vok') ? 'Préparation…' : 'Téléchargement…';
        try {
          const t = await voiceRun(m, lang);
          mark('vok');
          st.textContent = t ? '' : 'Aucune parole reconnue.';
          if (t) {
            vtx[m.id] = t;
            ta.value = t;
            ta.hidden = false;
            save.hidden = !mine;
            if (cur === m.room_id) drawMsgs();
            run.className = 'alt';
          }
        } catch (e) {
          console.error(e);
          st.textContent = 'Transcription impossible. Vérifiez votre connexion, puis réessayez.';
        }
        run.disabled = false;
        run.textContent = 'Refaire la transcription';
      },
    },
    ta.hidden ? 'Transcrire' : 'Refaire la transcription',
  );
  show(
    el('h2', {}, 'Texte du vocal'),
    el(
      'label',
      {},
      'Langue parlée',
      el(
        'select',
        {
          onchange: (e) => {
            lang = e.target.value;
            setConf('vl', lang);
          },
        },
        ...Object.entries(VL).map(([k, v]) => el('option', { value: k, selected: k === lang }, v[0])),
      ),
    ),
    !flag('vok') &&
      el(
        'p',
        { style: 'margin:0' },
        'La première fois, le téléphone télécharge environ 80 Mo, de préférence en Wi-Fi. La voix est traitée sur l’appareil et n’est envoyée nulle part.',
      ),
    run,
    st,
    ta,
    save,
    togg('Écrire le texte de mes vocaux automatiquement', conf('vauto', '') === '1', (v) =>
      setConf('vauto', v ? '1' : ''),
    ),
    el(
      'small',
      {},
      mine
        ? 'Relisez avant d’enregistrer : la transcription peut se tromper, surtout sur les noms, les dates et les heures.'
        : 'Ce texte n’est visible que par vous. Il peut contenir des erreurs.',
    ),
  );
}
// Après l'envoi d'un vocal, si l'option est activée
async function autoVoice(room, claude) {
  if (isPv(room)) return;
  if (!api.say2 || !window.Worker || !VOX)
    return (
      claude && toast('Claude ne peut pas écouter un vocal. Touchez les barres dans le champ pour dicter.')
    );
  if (claude) {
    if (
      !(await voiceOK(
        'Claude ne peut pas écouter un vocal. Votre téléphone peut l’écrire pour lui, et il vous répondra.',
      ))
    )
      return ask(room);
  } else if (conf('vauto', '') !== '1') {
    if (flag('vask')) return;
    mark('vask');
    const y = await new Promise((z) => {
      let ok = false;
      show(
        el('h2', {}, 'Ajouter le texte à vos vocaux ?'),
        el(
          'p',
          { style: 'margin:0' },
          'Sous chaque vocal, votre correspondant pourra aussi lire ce que vous dites. Pratique en réunion ou dans le train.',
        ),
        el(
          'button',
          {
            className: 'go',
            onclick: () => {
              ok = true;
              close();
            },
          },
          'Oui, automatiquement',
        ),
        el('button', { className: 'alt', onclick: close }, 'Non merci'),
        el('small', {}, 'Vous pourrez toujours toucher « Aa Écrire le texte » sous un vocal.'),
      );
      $('dlg').addEventListener('close', () => z(ok), { once: true });
    });
    if (!y || !(await voiceOK('Vos prochains vocaux seront accompagnés de leur texte.'))) return;
    setConf('vauto', '1');
  }
  try {
    const l = await api.msgs(room),
      m = l.filter((x) => x.sender === me && kind(x) === 'audio' && !x.transcript).at(-1);
    if (!m) return;
    const t = await voiceRun(m, vlang());
    mark('vok');
    if (t) {
      await api.say2(m.id, t);
      if (cur === room) await loadMsgs();
    } else if (!claude) return;
  } catch (e) {
    console.error(e);
    toast('Le texte du vocal n’a pas pu être écrit. Touchez « Aa » pour réessayer.');
  }
  if (claude) ask(room);
}
