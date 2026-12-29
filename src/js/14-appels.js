// ---------- Appels à deux (WebRTC) ----------
let call = null;
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
// Relais : indispensable quand un réseau mobile et un Wi-Fi ne peuvent pas se joindre directement.
// L'accès dure 12 h ; on le renouvelle après 6 h. Sans relais, l'appel est tenté en direct.
let relaisT = 0,
  relaisP = null;
const relais = () => {
  if (!api?.relais || Date.now() - relaisT < 216e5) return Promise.resolve();
  relaisP ??= api
    .relais()
    .then((r) => {
      if (!r?.iceServers?.length) return;
      ICE.iceServers = r.iceServers;
      relaisT = Date.now();
    })
    .catch((e) => console.warn(e))
    .finally(() => (relaisP = null));
  return Promise.race([relaisP, new Promise((y) => setTimeout(y, 3000))]);
};
const TEL = 'M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  X = 'M6 6l12 12M18 6L6 18';
const mediaFor = (v) =>
  navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: v ? { facingMode: 'user', width: { ideal: 960 } } : false,
  });
let ac;
function tone(on) {
  clearInterval(tone.t);
  if (!on) return;
  const b = () => {
    try {
      ac ??= new AudioContext();
      ac.resume();
      const o = ac.createOscillator(),
        g = ac.createGain();
      o.frequency.value = 440;
      g.gain.setValueAtTime(0.09, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.9);
      o.connect(g).connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + 1);
    } catch {}
    navigator.vibrate?.(300);
  };
  b();
  tone.t = setInterval(b, 2500);
}
const st = (t) => {
  const e = $('cst');
  if (e) e.textContent = t;
};
function callUI() {
  const c = call,
    r = rooms.find((x) => x.id === c.room),
    u = r ? other(r) : c.caller,
    B = (d, l, k, f) => el('button', { className: k, ariaLabel: l, onclick: f }, ico(d, 28)),
    C = $('call');
  C.className = 'ov' + (c.video ? ' vid' : '');
  C.hidden = false;
  const mute = (kind, e) => {
    const t = c.local?.getTracks().find((t) => t.kind === kind);
    if (t) {
      t.enabled = !t.enabled;
      e.currentTarget.classList.toggle('off', !t.enabled);
    }
  };
  C.replaceChildren(
    el('video', { id: 'rv', autoplay: true, playsInline: true, hidden: !c.video }),
    c.video && c.local ? el('video', { id: 'lv', autoplay: true, playsInline: true, muted: true }) : '',
    el(
      'div',
      { className: 'who' },
      av(nm(u), false, u),
      el('b', {}, nm(u)),
      el(
        'span',
        { id: 'cst' },
        c.out ? 'Appel en cours…' : c.video ? 'Appel vidéo entrant' : 'Appel entrant',
      ),
    ),
    el(
      'nav',
      {},
      ...(c.out || c.on
        ? [
            B(
              'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3M5 11a7 7 0 0014 0M12 18v3',
              'Couper le micro',
              '',
              (e) => mute('audio', e),
            ),
            c.video &&
              B('M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500', 'Couper la caméra', '', (e) =>
                mute('video', e),
              ),
            B(X, 'Raccrocher', 'no', () => hang()),
          ].filter(Boolean)
        : [B(X, 'Refuser', 'no', () => hang()), B(TEL, 'Répondre', 'ok', accept)]),
    ),
  );
  if (c.video && c.local) $('lv').srcObject = c.local;
  if (c.remote) $('rv').srcObject = c.remote;
}
async function dial(video) {
  if (call || !cur) return;
  const room = cur;
  relais();
  if (rooms.find((x) => x.id === room)?.is_group) return gAsk(video);
  let local;
  try {
    local = await mediaFor(video);
  } catch {
    return toast(
      video ? 'Autorisez la caméra et le micro pour appeler.' : 'Autorisez le micro pour appeler.',
    );
  }
  try {
    const c = await api.dial(room, video);
    call = { id: c.id, room, video, out: true, local, last: 0, q: [] };
    callUI();
    tone(true);
    watch();
    call.to = setTimeout(() => hang('Pas de réponse'), 45e3);
  } catch (e) {
    local.getTracks().forEach((t) => t.stop());
    oops(e);
  }
}
$('ca').onclick = () => dial(false);
$('cv').onclick = () => dial(true);
async function incoming() {
  if (call || !api?.ringing || !me) return;
  try {
    const c = await api.ringing();
    if (!c && !call) return gIncoming();
    if (!c || call) return;
    if (!rooms.some((r) => r.id === c.room_id)) await loadRooms();
    if (call || rooms.find((r) => r.id === c.room_id)?.muted) return;
    relais();
    call = { id: c.id, room: c.room_id, video: c.video, caller: c.caller, last: 0, q: [] };
    close();
    callUI();
    tone(true);
    watch();
    call.to = setTimeout(() => finish(), 46e3);
  } catch (e) {
    console.error(e);
  }
}
async function accept() {
  const c = call;
  if (!c || c.on) return;
  tone(false);
  st('Connexion…');
  let l;
  try {
    l = await mediaFor(c.video);
  } catch {
    toast(c.video ? 'Autorisez la caméra et le micro pour répondre.' : 'Autorisez le micro pour répondre.');
    return hang();
  }
  if (call !== c) return l.getTracks().forEach((t) => t.stop());
  c.local = l;
  try {
    if (!(await api.answer(c.id))) {
      toast('L’appel est terminé.');
      return finish();
    }
    c.on = true;
    clearTimeout(c.to);
    callUI();
    st('Connexion…');
    await relais();
    if (call !== c) return;
    peer(c);
    await api.signal(c.id, { t: 'accept' });
  } catch (e) {
    oops(e);
    hang();
  }
}
function peer(c) {
  const p = (c.pc = new RTCPeerConnection(ICE));
  c.remote = new MediaStream();
  c.local.getTracks().forEach((t) => p.addTrack(t, c.local));
  p.ontrack = (e) => {
    c.remote.addTrack(e.track);
    const v = $('rv');
    if (v) {
      v.srcObject = c.remote;
      v.play().catch(() => {});
    }
  };
  p.onicecandidate = (e) => {
    if (e.candidate && call === c) api.signal(c.id, { ice: e.candidate.toJSON() }).catch(() => {});
  };
  p.onconnectionstatechange = () => {
    if (call !== c) return;
    if (p.connectionState === 'connected') {
      clearTimeout(c.ct);
      clearTimeout(c.rt);
      c.re = 0;
      if (!c.t0) {
        c.t0 = Date.now();
        $('call').classList.add('live');
        c.tk = setInterval(() => st(dur(c)), 1000);
        st('0:00');
      }
    } else if (c.t0 && (p.connectionState === 'disconnected' || p.connectionState === 'failed')) {
      // Passage du Wi-Fi à la 5G en plein appel : on cherche un nouveau chemin avant d'abandonner
      st('Reconnexion…');
      clearTimeout(c.rt);
      c.rt = setTimeout(() => renouer(c), p.connectionState === 'failed' ? 0 : 2500);
    } else if (p.connectionState === 'failed')
      hang('Connexion impossible entre ces deux réseaux. Essayez en Wi-Fi.');
  };
  c.ct = setTimeout(() => {
    if (call === c && !c.t0) hang('Connexion impossible entre ces deux réseaux. Essayez en Wi-Fi.');
  }, 25e3);
}
async function renouer(c) {
  if (call !== c || !c.pc || c.pc.connectionState === 'connected') return;
  c.re = (c.re || 0) + 1;
  if (c.re > 5) return hang('L’appel a été coupé.');
  clearTimeout(c.rt);
  c.rt = setTimeout(() => renouer(c), 6000);
  try {
    if (!c.out) return await api.signal(c.id, { t: 're' });
    await c.pc.setLocalDescription(await c.pc.createOffer({ iceRestart: true }));
    await api.signal(c.id, { sdp: c.pc.localDescription.toJSON() });
  } catch (e) {
    console.warn(e);
  }
}
const dur = (c) => {
  const s = Math.round((Date.now() - c.t0) / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const watch = () => {
  call.poll = setInterval(pull, 1500);
  pull();
};
let pulling = false,
  again = false;
async function pull() {
  if (!call) return;
  if (pulling) {
    again = true;
    return;
  }
  pulling = true;
  const c = call;
  try {
    if (c.grp) await gPull(c);
    const [state, l] = c.grp ? ['active', []] : await api.pull(c.id, c.last);
    for (const m of l) {
      if (call !== c) break;
      c.last = m.id;
      if (m.sender !== me) await sig(c, m.data);
    }
    if (call === c && !c.grp) {
      if (state === 'ended') finish(c.out && !c.on ? 'Appel refusé' : '');
      else if (state === 'active' && !c.out && !c.on && !c.local) finish();
    }
  } catch (e) {
    console.error(e);
  }
  pulling = false;
  if (again) {
    again = false;
    pull();
  }
}
async function sig(c, d) {
  if (d.t === 'accept' && c.out && !c.pc) {
    c.on = true;
    clearTimeout(c.to);
    tone(false);
    st('Connexion…');
    await relais();
    if (call !== c) return;
    peer(c);
    await c.pc.setLocalDescription(await c.pc.createOffer());
    await api.signal(c.id, { sdp: c.pc.localDescription.toJSON() });
  } else if (d.t === 're' && c.out && c.pc) {
    if (Date.now() - (c.ra || 0) > 4000) {
      c.ra = Date.now();
      await c.pc.setLocalDescription(await c.pc.createOffer({ iceRestart: true }));
      await api.signal(c.id, { sdp: c.pc.localDescription.toJSON() });
    }
  } else if (d.sdp && c.pc) {
    await c.pc.setRemoteDescription(d.sdp);
    for (const i of c.q.splice(0)) await c.pc.addIceCandidate(i).catch(() => {});
    if (d.sdp.type === 'offer') {
      await c.pc.setLocalDescription(await c.pc.createAnswer());
      await api.signal(c.id, { sdp: c.pc.localDescription.toJSON() });
    }
  } else if (d.ice) {
    if (c.pc?.remoteDescription) await c.pc.addIceCandidate(d.ice).catch(() => {});
    else c.q.push(d.ice);
  }
}
function hang(msg) {
  const c = call;
  if (!c) return;
  if (c.grp) {
    gNo.add(c.id);
    return gEnd(msg);
  }
  api.hang(c.id).catch((e) => console.error(e));
  finish(msg);
}
function finish(msg) {
  const c = call;
  if (!c) return;
  call = null;
  tone(false);
  [c.poll, c.tk].forEach(clearInterval);
  [c.to, c.ct, c.rt].forEach(clearTimeout);
  c.pc?.close();
  c.local?.getTracks().forEach((t) => t.stop());
  $('call').hidden = true;
  $('call').replaceChildren();
  if (msg) toast(msg);
  if (c.out)
    post(
      c.room,
      { body: (c.video ? '📹 Appel vidéo' : '📞 Appel audio') + (c.t0 ? ' · ' + dur(c) : ' manqué') },
      true,
    );
}
addEventListener('pagehide', () => {
  if (call) hang();
});
