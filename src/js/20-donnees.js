// ---------- Données ----------
// App ouverte : un son, et un bandeau si le message arrive dans une autre conversation
let lastIn = null,
  bnT;
function pop() {
  if (conf('son', '1') !== '1') return;
  navigator.vibrate?.(60);
  try {
    ac ??= new AudioContext();
    ac.resume();
    const t = ac.currentTime;
    for (const [f, d] of [
      [660, 0],
      [990, 0.09],
    ]) {
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d);
      g.gain.linearRampToValueAtTime(0.16, t + d + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.2);
      o.connect(g).connect(ac.destination);
      o.start(t + d);
      o.stop(t + d + 0.22);
    }
  } catch {}
}
function banner(r) {
  $('bn')?.remove();
  clearTimeout(bnT);
  const out = () => {
      clearTimeout(bnT);
      b.remove();
    },
    b = el(
      'button',
      {
        id: 'bn',
        className: 'gl',
        ariaLabel: 'Nouveau message de ' + rn(r),
        onclick: () => {
          out();
          if ($('dlg').open) close();
          unalbum();
          open(r.id);
        },
      },
      av(rn(r), r.is_group, !r.is_group && other(r)),
      el(
        'span',
        {},
        el('b', {}, rn(r)),
        el('span', {}, (r.is_group ? nm(r.last.sender) + ' : ' : '') + sum(r.last).slice(0, 120)),
      ),
    );
  b.setAttribute('role', 'status');
  ($('dlg').open ? $('dlg') : document.body).append(b);
  bnT = setTimeout(out, 6000);
}
function arrivals() {
  const now = Object.fromEntries(rooms.map((r) => [r.id, r.last?.id || 0])),
    old = lastIn;
  lastIn = now;
  if (!old || document.hidden || call) return;
  const n = rooms
    .filter((r) => r.last && r.last.sender !== me && !r.muted && now[r.id] > (old[r.id] || 0))
    .sort((a, b) => b.last.id - a.last.id);
  if (!n.length) return;
  pop();
  const x = n.find((r) => r.id !== cur);
  if (x) banner(x);
}
async function loadRooms() {
  rooms = await api.rooms();
  arrivals();
  if (tab === 'people' || tab === 'calls') setTimeout(drawTab, 0);
  if (call && !call.grp && !call.on && !call.out && !document.querySelector('#call .who b')?.textContent)
    callUI();
  const u = rooms.reduce((a, r) => a + (r.muted ? 0 : r.unread), 0);
  if (u) navigator.setAppBadge?.(u)?.catch?.(() => {});
  else navigator.clearAppBadge?.()?.catch?.(() => {});
  if (rooms.some((r) => Object.keys(r.reads).some((u) => !people[u]))) people = await api.people();
  drawRooms();
  preload();
  if (cur) head();
  if (!aiSt.on) aiState();
}
// Derniers messages gardés en mémoire : une conversation s'ouvre déjà remplie, puis se met à jour
const vus = {};
let vusT;
function preload() {
  clearTimeout(vusT);
  vusT = setTimeout(async () => {
    for (const r of rooms.filter((r) => r.last && !r.gone && !r.archived && !r.private).slice(0, 10)) {
      if (document.hidden || call) return;
      if (r.id === cur || vus[r.id]?.at(-1)?.id === r.last.id) continue;
      try {
        vus[r.id] = await api.msgs(r.id);
      } catch {
        return;
      }
    }
  }, 600);
}
async function loadMsgs(stick) {
  const id = cur;
  if (!id) return;
  const l = await api.msgs(id);
  vus[id] = l.slice();
  if (id !== cur) return;
  if (msgs.length && l.length && msgs[0].id < l[0].id) l.unshift(...msgs.filter((m) => m.id < l[0].id));
  else more = l.length === 60;
  msgs = l;
  drawMsgs(stick === true);
  autoTr();
}
async function older() {
  const id = cur,
    l = await api.msgs(id, msgs[0].id).catch(oops);
  if (!l || id !== cur) return;
  more = l.length === 60;
  msgs = [...l, ...msgs];
  drawMsgs();
}
const seenNow = async () => {
  if (cur && !document.hidden && !pvHid(cur)) {
    const r = rooms.find((x) => x.id === cur);
    if (r?.unread) await api.read(cur);
  }
};
async function refresh() {
  try {
    loadStat();
    incoming();
    await loadRooms();
    await loadMsgs();
    await seenNow();
  } catch (e) {
    console.error(e);
  }
}
let rt;
const soon = () => {
  clearTimeout(rt);
  rt = setTimeout(refresh, 150);
};
function head() {
  const r = rooms.find((x) => x.id === cur);
  if (r) $('txt').placeholder = r.is_group && r.reads[ai] && api.tool ? 'Message ou @Claude' : 'Message';
  if (r)
    $('title').replaceChildren(
      av(rn(r), r.is_group, !r.is_group && other(r)),
      el(
        'span',
        {},
        rn(r),
        (r.is_group || r.ttl || online || r.private || (isDuo(r) && api.mkPriv)) &&
          el(
            'small',
            {},
            (isDuo(r) && api.mkPriv ? (online ? '✦ en ligne ' : '✦ assistée ') : online ? 'en ligne ' : '') +
              (r.private ? 'privée ' : '') +
              (r.ttl ? '⏱ éphémères ' : '') +
              (r.is_group ? (r.ttl ? '· ' : '') + Object.keys(r.reads).map(nm).join(', ') : ''),
          ),
      ),
    );
  if (r)
    $('calls').hidden =
      !api.dial ||
      !window.RTCPeerConnection ||
      (r.is_group
        ? !api.gStart || Object.keys(r.reads).filter((u) => !bots.has(u)).length < 2
        : bots.has(other(r)));
  $('cp').hidden = !api.mkPriv || !isDuo(r);
  gLive();
  pvBar();
}
async function open(id) {
  if (PVM.open && PVM.open !== id) pvHide();
  if (mr) {
    keep = false;
    mr.stop();
  }
  ctx = null;
  setCtx(null);
  $('txt').value = pvHid(id) ? '' : drafts[id] || '';
  size();
  cur = id;
  online = false;
  msgs = [];
  more = false;
  shown = 0;
  atEnd = true;
  $('down').hidden = true;
  paintWall();
  $('empty').hidden = true;
  document.querySelectorAll('.c').forEach((e) => (e.hidden = false));
  $('msgs').replaceChildren();
  $('typing').textContent = '';
  {
    const q = rooms.find((x) => x.id === id);
    if (vus[id]?.length && q?.last) {
      msgs = vus[id].filter((m) => !m.expires_at || new Date(m.expires_at) > new Date());
      more = msgs.length >= 60;
      drawMsgs(true);
    }
    $('sum').hidden = !(q?.is_group && q.reads[ai] && q.unread >= 3 && api.tool);
    if (!$('sum').hidden) {
      const n = q.unread,
        since = q.reads[me];
      $('sum').textContent = '✦ Résumer les ' + n + ' messages non lus';
      $('sum').onclick = () => {
        $('sum').hidden = true;
        tool({ kind: 'summary', room: id, since }, 'Résumé');
      };
    }
  }
  $('app').classList.add('open');
  if (location.hash !== '#chat')
    try {
      location.hash = 'chat';
    } catch {}
  mcpFill(id);
  head();
  who();
  drawRooms();
  api.join(id, typed);
  navigator.serviceWorker
    ?.getRegistration?.()
    .then((g) => g?.getNotifications())
    .then((l) =>
      l?.forEach((n) => {
        if (n.data?.room === id) n.close();
      }),
    )
    .catch(() => {});
  try {
    await loadMsgs(true);
    await seenNow();
    await loadRooms();
  } catch (e) {
    oops(e);
  }
  // Un seul geste : toucher la conversation lance la reconnaissance
  if (
    cur === id &&
    pvHid(id) &&
    conf('pvf:' + me, '') &&
    navigator.userActivation?.isActive &&
    pvState() === 'ok'
  )
    pvReveal();
  try {
    if (!localStorage.tip && !isPv(id)) {
      localStorage.tip = 1;
      toast('Appui long : options. Glissez à droite : répondre. Double appui : ❤️');
    }
  } catch {}
}
const shut = () => {
  pvHide();
  $('sum').hidden = true;
  if (mr) {
    keep = false;
    mr.stop();
  }
  if (dc) dicEnd();
  cur = null;
  setTimeout(() => {
    if (!cur) $('ctx').hidden = true;
  }, 0);
  $('txt').blur();
  $('down').hidden = true;
  $('app').classList.remove('open');
  setTimeout(() => {
    if (!cur) {
      document.querySelectorAll('.c').forEach((e) => (e.hidden = true));
      $('empty').hidden = false;
    }
  }, 0);
  drawRooms();
};
$('back').onclick = () => {
  const h = location.hash === '#chat';
  shut();
  try {
    if (h && !IOS) history.back();
    else history.replaceState(null, '', '#');
  } catch {}
};
// Android : la touche Retour ferme d'abord le panneau ouvert
if (!IOS && window.CloseWatcher)
  for (const [i, f] of [
    ['abm', () => unalbum()],
    ['cm', () => uncm()],
    [
      'mv',
      () => {
        $('mv').hidden = true;
        $('mv').replaceChildren();
      },
    ],
    ['sv', () => unview()],
  ]) {
    let w = null;
    new MutationObserver(() => {
      const on = !$(i).hidden;
      if (on && !w) {
        try {
          w = new CloseWatcher();
          w.onclose = () => {
            w = null;
            if (!$(i).hidden) f();
          };
        } catch {
          w = null;
        }
      } else if (!on && w) {
        const x = w;
        w = null;
        x.destroy();
      }
    }).observe($(i), { attributes: true, attributeFilter: ['hidden'] });
  }
addEventListener('hashchange', () => {
  if (location.hash !== '#chat' && cur) shut();
});
let tt;
const typed = (u) => {
  if (u === me) return;
  $('typing').textContent = nm(u) + ' écrit…';
  clearTimeout(tt);
  tt = setTimeout(() => ($('typing').textContent = ''), 3000);
};
// Contact IA : l'app demande une réponse après chaque message envoyé dans sa conversation
const AIERR = {
  no_key: 'La clé Claude n’est pas encore enregistrée dans Supabase.',
  bad_key: 'La clé Claude est refusée. Vérifiez-la dans Supabase.',
  credit: 'Le crédit de la clé Claude est épuisé.',
  limit: 'Vous avez atteint la limite de messages à Claude pour aujourd’hui.',
  not_allowed: 'Claude n’est pas activé pour vous. Demandez-le dans les Réglages.',
  off: 'Claude est désactivé pour le moment.',
  budget_me: 'Vous avez atteint votre budget Claude de ce mois.',
  budget: 'Le budget Claude du mois est atteint.',
};
async function ask(room) {
  const r = rooms.find((x) => x.id === room);
  if (!ai || !r || !r.reads[ai]) return;
  if (!api.ask) return void (api.myAi && toast(AIERR[aiSt.can_ask ? 'not_allowed' : 'off']));
  const w = () => {
    if (cur === room) {
      clearTimeout(tt);
      $('typing').textContent = nm(ai) + ' écrit…';
    }
  };
  // Seul à seul avec Claude : il peut lire les conversations assistées, si la personne l'accepte
  let lire = false;
  if (!r.is_group && canRep()) {
    if (!flag('lit') && !flag('nolit') && !(await repOk())) mark('nolit');
    lire = !!flag('lit');
  }
  w();
  try {
    const d = await api.ask(room, lire);
    if (d?.error && d.error !== 'nothing')
      toast(AIERR[d.error] || 'Claude ne répond pas. Réessayez dans un instant.');
  } catch (e) {
    console.error(e);
    toast('Claude ne répond pas. Réessayez dans un instant.');
  }
  if (cur === room) $('typing').textContent = '';
  refresh();
  if (lire) loadMcp();
}
async function post(room, m, fw) {
  const q = rooms.find((x) => x.id === room);
  if (q && !q.is_group && blocks.includes(other(q))) {
    toast('Vous avez bloqué ce contact. Débloquez-le pour lui écrire.');
    return false;
  }
  const c = !fw && room === cur && ctx && !ctx.ed ? ctx : null;
  if (c) m.reply_to = c.m.id;
  try {
    await api.send(room, m);
    if (room === cur) $('sum').hidden = true;
    if (c && ctx === c) setCtx(null);
    if ((!q?.is_group && !(m.file_type || '').startsWith('audio/')) || /@claude/i.test(m.body || ''))
      ask(room);
    if (room === cur) await loadMsgs(true);
    await loadRooms();
    return true;
  } catch (e) {
    e?.pv
      ? (toast(e.pv), pvBar())
      : e?.code === '42501'
        ? toast('Vous ne pouvez pas écrire à cette personne.')
        : oops(e);
    return false;
  }
}
$('comp').onsubmit = async (e) => {
  e.preventDefault();
  const t = $('txt'),
    s = t.value.trim(),
    room = cur;
  if (!s) return;
  if (ctx?.ed) {
    const m = ctx.m;
    try {
      await api.edit(m.id, s);
      setCtx(null);
      await loadMsgs();
      loadRooms();
    } catch (x) {
      /too_late/.test(x?.message)
        ? toast('Un message ne peut être modifié que pendant 15 minutes.')
        : oops(x);
    }
    return;
  }
  delete drafts[room];
  mcpDone(room);
  const w = s.match(/^\/wiki(?:\s+(.+))?$/is);
  t.value = '';
  size();
  if (w) return wikiSearch(w[1] || '');
  const card = await wikiLink(s);
  if (!(await post(room, card ? { wiki: card } : { body: s })) && cur === room && !t.value) {
    t.value = s;
    size();
  }
};
const NOMIC = !window.MediaRecorder || !navigator.mediaDevices;
const size = () => {
  const t = $('txt');
  t.style.height = 'auto';
  t.style.height = t.scrollHeight > 0 ? t.scrollHeight + 'px' : '';
  const k = !!t.value.trim();
  $('send').hidden = !k && !NOMIC;
  $('mic').hidden = k || NOMIC;
  $('wr').hidden = !k || !api?.tool || isPv(cur);
  if (cur && !ctx?.ed) drafts[cur] = t.value;
};
let lt = 0;
$('txt').oninput = () => {
  size();
  if (!$('txt').value.trim() && !ctx?.ed) mcpDone(cur);
  if (Date.now() - lt > 2000) {
    lt = Date.now();
    api.typing(me);
  }
};
$('txt').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) {
    e.preventDefault();
    $('comp').requestSubmit();
  }
};
$('wk').onclick = plus;
$('alb').onclick = () => albumUI();
// Dictée en direct : le moteur du téléphone écrit dans le champ pendant qu'on parle
let dc = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function dicEnd() {
  const d = dc;
  dc = null;
  $('dic').classList.remove('on');
  $('dic').ariaPressed = 'false';
  $('txt').placeholder = d?.ph || 'Message';
  if (d) {
    clearTimeout(d.t);
    try {
      d.r.stop();
    } catch {}
  }
}
function dicHelp(code) {
  show(
    el('h2', {}, 'La dictée ne démarre pas'),
    el(
      'p',
      { style: 'margin:0' },
      IOS
        ? 'Vérifiez ce réglage de l’iPhone : Réglages > Général > Clavier > Activer Dictée. Puis réessayez.'
        : 'Autorisez le micro pour cette page, puis réessayez.',
    ),
    IOS &&
      el(
        'p',
        { style: 'margin:0' },
        'Autre moyen, qui marche toujours : ouvrez le clavier et touchez le petit micro en bas à droite. Le texte s’écrit aussi dans le champ.',
      ),
    el(
      'button',
      {
        className: 'go',
        onclick: () => {
          close();
          $('txt').focus();
        },
      },
      'Ouvrir le clavier',
    ),
    el('small', {}, 'Code : ' + code),
  );
}
function dicGo() {
  const room = cur,
    x = $('txt');
  if (!SR) return dicHelp('absent');
  const d = {
    r: new SR(),
    ph: x.placeholder,
    base: x.value.trim() ? x.value.trim() + ' ' : '',
    room,
    heard: false,
  };
  dc = d;
  const g = d.r;
  g.lang =
    { fr: 'fr-FR', it: 'it-IT', de: 'de-DE', en: 'en-US', es: 'es-ES', pt: 'pt-PT' }[vlang()] || 'fr-FR';
  g.interimResults = true;
  g.continuous = IOS;
  g.onstart = () => {
    if (dc === d) x.placeholder = 'Parlez…';
  };
  g.onresult = (e) => {
    if (dc !== d || cur !== room) return;
    d.heard = true;
    clearTimeout(d.t);
    const t = [...e.results]
      .map((k) => k[0].transcript.trim())
      .filter(Boolean)
      .join(' ');
    x.value = (d.base + t).slice(0, 4000);
    size();
    x.scrollTop = x.scrollHeight;
  };
  g.onerror = (e) => {
    if (dc !== d) return;
    const c = e.error;
    dicEnd();
    if (c === 'no-speech') toast('Je n’ai rien entendu.');
    else if (c === 'network') toast('La dictée a besoin d’Internet.');
    else if (c !== 'aborted') dicHelp(c);
  };
  g.onend = () => {
    if (dc !== d) return;
    const again = d.heard && !IOS && cur === room;
    dicEnd();
    if (again) dicGo();
  };
  d.t = setTimeout(() => {
    if (dc === d && !d.heard) {
      dicEnd();
      dicHelp('silence');
    }
  }, 12000);
  $('dic').classList.add('on');
  $('dic').ariaPressed = 'true';
  x.blur();
  try {
    g.start();
  } catch (e) {
    dicEnd();
    dicHelp(e.name);
  }
}
$('dic').onclick = () => (dc ? dicEnd() : dicGo());
$('comp').addEventListener('submit', () => dc && dicEnd(), true);
document.addEventListener('visibilitychange', () => document.hidden && dc && dicEnd());
$('ph').onclick = () => $('file').click();
for (const i of ['file', 'fcam', 'fimg'])
  $(i).onchange = async () => {
    const fs = [...$(i).files],
      room = cur;
    $(i).value = '';
    for (const f of fs) {
      try {
        toast('Envoi…');
        let b = null;
        if (/^image\/(?!gif|svg)/.test(f.type)) b = await jpeg(f, 1600).catch(() => null);
        if (b) await post(room, { image_path: await api.upload(room, b) });
        else {
          if (f.size > 20971520) {
            toast('« ' + f.name + ' » dépasse 20 Mo.');
            continue;
          }
          await post(room, {
            file_path: await api.put(room, f, (f.name.match(/\.([a-z0-9]{1,8})$/i) || [, 'bin'])[1]),
            file_name: f.name.slice(-160),
            file_type: (f.type || 'application/octet-stream').slice(0, 120),
          });
        }
        $('toast')?.remove();
      } catch (e) {
        oops(e);
      }
    }
  };
$('send').onpointerdown = (e) => e.preventDefault(); // garde le clavier ouvert
$('new').onclick = async () => {
  try {
    people = await api.people();
  } catch (e) {
    return oops(e);
  }
  const go = async (n, p) => {
      try {
        const id = await api.create(n, p, n !== null);
        close();
        await loadRooms();
        open(id);
      } catch (e) {
        oops(e);
      }
    },
    ids = contacts(),
    hum = ids.filter((i) => !bots.has(i));
  const name = el('input', { maxLength: 60, placeholder: 'Nom du groupe', ariaLabel: 'Nom du groupe' });
  show(
    el('h2', {}, 'Nouvelle conversation'),
    el('button', { className: 'ln', onclick: invite }, ico('M12 5v14M5 12h14'), 'Inviter un proche'),
    hum.length > 0 &&
      api.mkPriv &&
      el('button', { className: 'ln', onclick: pvNew }, ico(LOCK), 'Conversation privée'),
    hum.length > 0 &&
      el(
        'button',
        {
          className: 'ln',
          onclick: () =>
            show(
              el('h2', {}, 'Nouveau groupe'),
              name,
              ...pick(hum, 'Créer le groupe', (p) => go(name.value, p)),
            ),
        },
        ico('M8 11a3 3 0 100-6 3 3 0 000 6zM2 20c0-4 3-6 6-6s6 2 6 6M16 11a3 3 0 100-6M17 14c3 0 5 2 5 6'),
        'Nouveau groupe',
      ),
    ids.length > 0 && el('div', { className: 'sec', style: 'margin-left:0' }, 'Mes contacts'),
    ...ids.map((i) =>
      el('button', { className: 'ln', onclick: () => go(null, [i]) }, av(people[i], false, i), people[i]),
    ),
  );
};
