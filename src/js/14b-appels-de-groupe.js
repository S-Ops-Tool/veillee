// ---------- Appels de groupe : quatre personnes au plus, chacune reliée directement aux autres ----------
// Le serveur dit qui est là et transporte les signaux ; le son et l'image vont d'un téléphone à l'autre.
// Chaque entrée dans l'appel a son numéro (sid). Pour chaque paire, le plus petit numéro propose la connexion.
const gNo = new Set();
const gSid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const gMedia = (v) =>
  navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true },
    video: v
      ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } }
      : false,
  });
const gStop = (l) => l?.getTracks().forEach((t) => t.stop());
const gFull = 'L’appel est complet (4 personnes).';
function gAsk(video) {
  const room = cur;
  if (call || !room) return;
  show(
    el('h2', {}, video ? 'Appel vidéo de groupe' : 'Appel audio de groupe'),
    el('p', { style: 'margin:0' }, 'Tous les membres seront appelés. Quatre personnes au plus dans l’appel.'),
    el('button', { className: 'go', onclick: () => (close(), gDial(room, video)) }, 'Appeler le groupe'),
    el('button', { className: 'alt', onclick: close }, 'Annuler'),
  );
}
async function gDial(room, video, id) {
  if (call) return;
  let local;
  try {
    local = await gMedia(video);
  } catch {
    return toast(
      video ? 'Autorisez la caméra et le micro pour appeler.' : 'Autorisez le micro pour appeler.',
    );
  }
  await relais();
  if (call) return gStop(local);
  try {
    const sid = gSid(),
      r = id ? { id, video, state: await api.gJoin(id, sid) } : await api.gStart(room, video, sid);
    if (r.state !== 'ok') {
      gStop(local);
      gLive(true);
      return toast(r.state === 'full' ? gFull : 'L’appel est terminé.');
    }
    // Un appel était déjà en cours : on le rejoint tel qu'il est
    if (r.video !== video) local.getVideoTracks().forEach((t) => (t.stop(), local.removeTrack(t)));
    call = {
      grp: true,
      on: true,
      id: r.id,
      room,
      video: r.video,
      local,
      sid,
      last: 0,
      seen: Date.now(),
      P: new Map(),
    };
    gUI();
    watch();
    gLive(true);
  } catch (e) {
    gStop(local);
    oops(e);
  }
}
async function gIncoming() {
  if (call || !api?.gRing || !me) return;
  try {
    const c = await api.gRing();
    if (!c || call || gNo.has(c.id)) return;
    if (!rooms.some((r) => r.id === c.room_id)) await loadRooms();
    if (call) return;
    const k = (call = { grp: true, ring: true, id: c.id, room: c.room_id, video: c.video, caller: c.caller });
    close();
    gUI();
    tone(true);
    k.to = setTimeout(() => call === k && gEnd(), 46e3);
    k.tk = setInterval(async () => {
      const n = await api.gRing().catch(() => c);
      if (call === k && k.ring && n?.id !== k.id) gEnd();
    }, 3000);
  } catch (e) {
    console.error(e);
  }
}
async function gAccept() {
  const c = call;
  if (!c?.ring) return;
  gNo.add(c.id);
  gEnd();
  await gDial(c.room, c.video, c.id);
}
function gUI() {
  const c = call,
    r = rooms.find((x) => x.id === c.room),
    B = (d, l, k, f) => el('button', { className: k, ariaLabel: l, onclick: f }, ico(d, 28)),
    C = $('call');
  C.className = 'ov grp' + (c.video ? ' vid' : '') + (c.ring ? '' : ' live');
  C.hidden = false;
  if (c.ring)
    return C.replaceChildren(
      el(
        'div',
        { className: 'who' },
        av(r ? rn(r) : '?', true),
        el('b', {}, brut(r ? rn(r) : '')),
        el('span', {}, brut(nm(c.caller))),
        el('span', { id: 'cst' }, c.video ? 'Appel vidéo de groupe' : 'Appel audio de groupe'),
      ),
      el(
        'nav',
        {},
        B(X, 'Refuser', 'no', () => hang()),
        B(TEL, 'Répondre', 'ok', gAccept),
      ),
    );
  const mute = (kind) => (e) => {
    const t = c.local.getTracks().find((t) => t.kind === kind);
    if (!t) return;
    t.enabled = !t.enabled;
    e.currentTarget.classList.toggle('off', !t.enabled);
  };
  C.replaceChildren(
    el(
      'div',
      { className: 'gh2' },
      el('b', {}, brut(r ? rn(r) : '')),
      el('span', { id: 'cst' }, 'Appel en cours…'),
    ),
    el('div', { id: 'gtl' }),
    el(
      'nav',
      {},
      B(
        'M12 3a3 3 0 00-3 3v5a3 3 0 006 0V6a3 3 0 00-3-3M5 11a7 7 0 0014 0M12 18v3',
        'Couper le micro',
        '',
        mute('audio'),
      ),
      c.video ? B('M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500', 'Couper la caméra', '', mute('video')) : '',
      B(X, 'Raccrocher', 'no', () => hang()),
    ),
  );
  gTiles();
}
function gTiles() {
  const c = call,
    G = $('gtl');
  if (!c?.grp || !G) return;
  const L = [[me, { s: 'moi', st: c.local }], ...c.P];
  G.dataset.n = L.length;
  for (const t of [...G.children]) if (!L.some(([u, p]) => t.dataset.k === u + p.s)) t.remove();
  for (const [u, p] of L) {
    let t = [...G.children].find((t) => t.dataset.k === u + p.s);
    if (!t) {
      const v = el(c.video ? 'video' : 'audio', { autoplay: true, playsInline: true, muted: u === me });
      v.srcObject = p.st;
      v.play?.().catch(() => {});
      t = el(
        'div',
        { className: 'gv' + (u === me ? ' moi' : '') },
        v,
        av(nm(u), false, u),
        el('span', {}, el('b', {}, brut(nm(u))), el('small')),
      );
      t.dataset.k = u + p.s;
      G.append(t);
    }
    t.classList.toggle('ok', u === me || !!p.ok);
    t.querySelector('small').textContent =
      u === me || p.ok ? '' : p.bad ? 'Connexion impossible' : 'Connexion…';
  }
  if (!c.P.size) st(c.t0 ? 'Vous êtes seul dans l’appel' : 'Appel en cours…');
}
function gPeer(c, u, s) {
  const pc = new RTCPeerConnection(ICE),
    p = { u, s, pc, q: [], st: new MediaStream(), n: 0, offer: c.sid < s };
  c.P.set(u, p);
  c.local.getTracks().forEach((t) => pc.addTrack(t, c.local));
  pc.ontrack = (e) => {
    p.st.addTrack(e.track);
    const t = [...($('gtl')?.children || [])].find((t) => t.dataset.k === u + s);
    t?.firstChild.play?.().catch(() => {});
  };
  pc.onicecandidate = (e) => e.candidate && gSend(c, p, { ice: e.candidate.toJSON() });
  pc.onconnectionstatechange = () => {
    if (call !== c || c.P.get(u) !== p) return;
    const k = pc.connectionState;
    p.ok = k === 'connected';
    if (p.ok) {
      p.n = 0;
      p.bad = false;
      clearTimeout(p.to);
      for (const x of pc.getSenders())
        if (x.track?.kind === 'video') {
          const a = x.getParameters();
          if (a.encodings?.length) {
            a.encodings[0].maxBitrate = 500e3;
            x.setParameters(a).catch(() => {});
          }
        }
    } else if (k === 'failed') gRetry(c, p);
    gTiles();
  };
  gWatch(c, p);
  if (p.offer) gOffer(c, p).catch((e) => console.error(e));
  return p;
}
const gSend = (c, p, d) =>
  call === c && api.gSig(c.id, p.u, { ...d, to: p.s, from: c.sid }).catch((e) => console.error(e));
async function gOffer(c, p, iceRestart) {
  await p.pc.setLocalDescription(await p.pc.createOffer({ iceRestart: !!iceRestart }));
  await gSend(c, p, { sdp: p.pc.localDescription.toJSON() });
}
function gWatch(c, p) {
  clearTimeout(p.to);
  p.to = setTimeout(() => call === c && c.P.get(p.u) === p && !p.ok && gRetry(c, p), 15e3);
}
function gRetry(c, p) {
  if (++p.n > 3) {
    p.bad = true;
    return gTiles();
  }
  gWatch(c, p);
  if (p.offer && p.pc.signalingState !== 'closed') gOffer(c, p, true).catch((e) => console.error(e));
}
async function gGot(c, p, d) {
  if (d.sdp) {
    await p.pc.setRemoteDescription(d.sdp);
    for (const i of p.q.splice(0)) await p.pc.addIceCandidate(i).catch(() => {});
    if (d.sdp.type === 'offer') {
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await gSend(c, p, { sdp: p.pc.localDescription.toJSON() });
    }
  } else if (d.ice) {
    if (p.pc.remoteDescription) await p.pc.addIceCandidate(d.ice).catch(() => {});
    else p.q.push(d.ice);
  }
}
function gDrop(c, p) {
  clearTimeout(p.to);
  p.pc.close();
  if (c.P.get(p.u) === p) c.P.delete(p.u);
}
async function gPull(c) {
  if (c.ring) return;
  const late = Date.now() - c.seen > 18e3,
    d = await api.gPull(c.id, c.sid, c.last);
  if (call !== c) return;
  c.seen = Date.now();
  if (d.state === 'ended') return gEnd('L’appel est terminé.');
  if (d.state === 'out' || late) {
    // Le téléphone était en veille : les autres nous ont retiré, on entre à nouveau
    for (const p of [...c.P.values()]) gDrop(c, p);
    const s = gSid(),
      e = await api.gJoin(c.id, s);
    if (call !== c) return void (e === 'ok' && api.gLeave(c.id, s).catch(() => {}));
    if (e !== 'ok') return gEnd(e === 'full' ? gFull : 'L’appel est terminé.');
    c.sid = s;
    return gTiles();
  }
  const W = d.who || [];
  for (const p of [...c.P.values()]) if (!W.some((w) => w.u === p.u && w.s === p.s)) gDrop(c, p);
  for (const w of W) if (!c.P.has(w.u)) gPeer(c, w.u, w.s);
  if (W.length && !c.t0) {
    c.t0 = Date.now();
    c.tk = setInterval(() => c.P.size && st(dur(c)), 1000);
    st('0:00');
  }
  gTiles();
  for (const m of d.sig || []) {
    c.last = Math.max(c.last, m.id);
    const p = c.P.get(m.u);
    if (call === c && p && m.d.to === c.sid && m.d.from === p.s)
      await gGot(c, p, m.d).catch((e) => console.error(e));
  }
}
function gEnd(msg) {
  const c = call;
  if (!c?.grp) return;
  call = null;
  tone(false);
  [c.poll, c.tk].forEach(clearInterval);
  clearTimeout(c.to);
  if (!c.ring)
    api
      .gLeave(c.id, c.sid)
      .then(() => gLive(true))
      .catch((e) => console.error(e));
  for (const p of [...(c.P?.values() || [])]) gDrop(c, p);
  gStop(c.local);
  $('call').hidden = true;
  $('call').replaceChildren();
  if (msg) toast(msg);
}
// Bandeau « Rejoindre » dans la conversation du groupe
let gAt = 0,
  gRoom = null;
async function gLive(force) {
  const b = $('glv'),
    id = cur,
    r = rooms.find((x) => x.id === id);
  if (!r?.is_group || !api.gLive || !window.RTCPeerConnection) return void (b.hidden = true);
  if (gRoom !== id) b.hidden = true;
  else if (!force && Date.now() - gAt < 5000) return;
  gRoom = id;
  gAt = Date.now();
  const c = await api.gLive(id).catch(() => null);
  if (cur !== id) return;
  b.hidden = !c || !!call;
  if (!c) return;
  $('sum').hidden = true;
  b.replaceChildren(
    ico(c.video ? 'M3 6h12v12H3zM15 10.500l6-3.500v10l-6-3.500' : TEL, 20),
    el('span', {}, 'Rejoindre l’appel'),
    String(c.who?.length || 1),
  );
  b.onclick = () => gDial(id, c.video, c.id);
}
