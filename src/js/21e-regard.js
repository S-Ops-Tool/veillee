// ---------- Conversations privées masquées : rien n'est affiché ni déchiffré tant que la personne n'est pas reconnue ----------
// Une IA qui regarde l'écran ou qui pilote le téléphone peut toucher un bouton, pas présenter un visage ou une empreinte.
// Reconnue une fois, la personne l'est pour dix minutes d'usage ; fermer l'app oublie tout
const PVM = { open: null, back: null, until: 0, busy: false, fails: 0, bio: false, drafts: {} };
const PV_IDLE = 180e3,
  PV_KNOWN = 600e3;
const pvBioReady = (async () => {
  try {
    PVM.bio = !!(await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.());
  } catch {}
})();
// Sans réglage pour le couper : chacun doit pouvoir compter sur la même protection chez l'autre
const pvMaskOn = () => true,
  pvHid = (r) => !!r && isPv(r) && pvMaskOn() && PVM.open !== r,
  pvMasked = (m) => ({
    ...m,
    pv: true,
    lock: true,
    body: T('🔒 Message privé'),
    file_path: null,
    file_type: null,
    image_path: null,
    wiki: null,
  });
// Reconnaissance par le téléphone (Face ID, empreinte ou son code). Vrai seulement si elle a eu lieu.
async function pvFace(anew) {
  await pvBioReady;
  if (!PVM.bio) return false;
  const k = 'pvf:' + me,
    id = !anew && conf(k, ''),
    rnd = (n) => crypto.getRandomValues(new Uint8Array(n)),
    seen = (d) => !!(new Uint8Array(d)[32] & 4);
  PVM.busy = true;
  try {
    if (id) {
      const c = await navigator.credentials.get({
        publicKey: {
          challenge: rnd(32),
          rpId: location.hostname,
          allowCredentials: [{ type: 'public-key', id: raw(id), transports: ['internal'] }],
          userVerification: 'required',
          timeout: 60000,
        },
      });
      return seen(c.response.authenticatorData);
    }
    const c = await navigator.credentials.create({
      publicKey: {
        challenge: rnd(32),
        rp: { id: location.hostname, name: 'Communication' },
        user: { id: rnd(16), name: 'Conversations privées', displayName: 'Conversations privées' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'discouraged',
          userVerification: 'required',
        },
        timeout: 60000,
      },
    });
    if (c.response.getAuthenticatorData && !seen(c.response.getAuthenticatorData())) return false;
    setConf(k, pvB64(new Uint8Array(c.rawId)));
    return true;
  } catch (e) {
    console.warn('reconnaissance', e?.name);
    return false;
  } finally {
    PVM.busy = false;
  }
}
// Première fois : on explique avant que le téléphone n'ouvre sa fenêtre
const pvFaceAsk = (anew) =>
  new Promise((done) => {
    let r = false;
    $('dlg').addEventListener('close', () => done(r), { once: true });
    show(
      el('h2', {}, 'Vous seul ouvrez vos messages privés'),
      pvP(
        'Votre téléphone va enregistrer une clé d’accès pour Communication. Ensuite, il vous reconnaîtra par votre visage, votre empreinte ou son code. Une IA ne peut pas le faire à votre place.',
      ),
      el(
        'button',
        {
          className: 'go',
          onclick: async (e) => {
            e.target.disabled = true;
            r = await pvFace(anew);
            e.target.disabled = false;
            if (r) close();
            else toast('Le téléphone ne vous a pas reconnu. Réessayez.');
          },
        },
        'Continuer',
      ),
      el('button', { className: 'alt', onclick: close }, 'Annuler'),
    );
  });
const pvNoBio = () =>
  show(
    el('h2', {}, 'Cet appareil ne peut pas vous reconnaître'),
    pvP(
      'Les conversations privées s’ouvrent seulement sur un appareil protégé par un visage, une empreinte ou un code. La règle est la même pour vous et pour votre contact.',
    ),
    pvP('Activez le verrouillage de l’écran dans les réglages de l’appareil, puis rouvrez Communication.'),
    el('button', { className: 'go', onclick: close }, 'Compris'),
  );
async function pvMe({ strict = false, auto = false } = {}) {
  if (!strict && Date.now() < PVM.until) return true;
  await pvBioReady;
  if (!PVM.bio) return (auto || pvNoBio(), false);
  const known = conf('pvf:' + me, '');
  // Lancée toute seule à l'ouverture, une tentative ratée ne compte pas et n'affiche rien
  if (auto && !known) return false;
  if (known ? await pvFace() : await pvFaceAsk()) {
    PVM.fails = 0;
    PVM.until = Date.now() + PV_KNOWN;
    return true;
  }
  if (known && !auto) {
    // La clé d'accès a peut-être été supprimée du téléphone : en refaire une exige aussi d'être reconnu
    if (++PVM.fails < 3) toast('Le téléphone ne vous a pas reconnu. Réessayez.');
    else
      toast('Toujours pas reconnu ?', 'Refaire la clé d’accès', async () => {
        if (await pvFaceAsk(true)) {
          PVM.fails = 0;
          PVM.until = Date.now() + PV_KNOWN;
          if (pvHid(cur)) pvReveal();
        }
      });
  }
  return false;
}
let pvT;
const pvTouch = () => {
  clearTimeout(pvT);
  if (PVM.open) PVM.until = Math.max(PVM.until, Date.now() + PV_KNOWN);
  if (PVM.open)
    pvT = setTimeout(() => {
      const busy = call || mr || [...document.querySelectorAll('audio,video')].some((x) => !x.paused);
      busy ? pvTouch() : pvHide();
    }, PV_IDLE);
};
for (const t of ['pointerdown', 'keydown', 'touchmove', 'wheel', 'input'])
  document.addEventListener(t, pvTouch, { passive: true, capture: true });
async function pvReveal(auto) {
  const id = cur;
  if (!pvHid(id) || PVM.busy) return;
  if (!(await pvMe({ auto }))) return;
  if (cur !== id || document.hidden) return;
  PVM.open = id;
  pvTouch();
  if (PVM.drafts[id] && !$('txt').value) $('txt').value = PVM.drafts[id];
  delete PVM.drafts[id];
  size();
  try {
    await loadMsgs(true);
    await seenNow();
  } catch (e) {
    oops(e);
  }
  pvBar();
}
// Efface de l'écran et de la mémoire ce qui a été déchiffré
function pvHide() {
  const id = PVM.open;
  if (!id) return;
  PVM.open = null;
  clearTimeout(pvT);
  delete vus[id];
  delete drafts[id];
  PV.seen.clear();
  for (const [k, u] of Object.entries(PV.urls)) {
    Promise.resolve(u)
      .then((x) => URL.revokeObjectURL(x))
      .catch(() => {});
    delete PV.urls[k];
  }
  if (cur !== id) return;
  if ($('txt').value.trim() && !ctx?.ed) PVM.drafts[id] = $('txt').value;
  setCtx(null);
  $('txt').value = '';
  size();
  if (!$('cm').hidden) uncm();
  $('mv').hidden = true;
  $('mv').replaceChildren();
  if ($('dlg').open) close();
  msgs = [];
  drawMsgs(true);
  pvBar();
}
// À la place des messages : des formes au hasard, qui ne disent rien de leur longueur
const pvShapes = () =>
  el(
    'div',
    { className: 'pvs', 'aria-hidden': 'true' },
    ...Array.from({ length: 7 }, (_, i) =>
      el('i', {
        className: Math.random() < 0.5 ? 'me' : '',
        style: `width:${35 + Math.random() * 40}%;height:${i % 3 ? 40 : 62}px`,
      }),
    ),
  );
document.addEventListener('visibilitychange', () => {
  if (PVM.busy) return;
  if (document.hidden) {
    PVM.back = PVM.open;
    pvHide();
  } else {
    const b = PVM.back;
    PVM.back = null;
    if (b && cur === b && Date.now() < PVM.until) pvReveal(true);
  }
});
