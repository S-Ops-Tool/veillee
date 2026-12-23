// ---------- Notifications ----------
const IOS =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
  APP = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const canPush = () =>
  'PushManager' in window && 'Notification' in window && !!navigator.serviceWorker && !!api.savePush;
let pushed = false,
  phide = null;
const key = () =>
  Uint8Array.from(
    atob(VAPID.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (VAPID.length % 4)) % 4)),
    (c) => c.charCodeAt(0),
  );
async function subscribe() {
  const g = await navigator.serviceWorker.ready,
    j = (
      (await g.pushManager.getSubscription()) ||
      (await g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key() }))
    ).toJSON();
  await api.savePush(j.endpoint, j.keys.p256dh, j.keys.auth);
  pushed = true;
}
async function enable() {
  const p = await Notification.requestPermission();
  if (p !== 'granted') {
    tips();
    return toast('Notifications refusées. Vous pouvez les autoriser dans les réglages du téléphone.');
  }
  try {
    await subscribe();
    try {
      delete localStorage.nopush;
    } catch {}
    toast('Notifications activées');
  } catch (e) {
    oops(e);
  }
  tips();
}
// Test complet : envoi, réception par le téléphone, conseils si rien ne s'affiche
const PHONE = () =>
  IOS
    ? el(
        'p',
        { style: 'margin:0' },
        'Sur iPhone : Réglages > Notifications > Communication. Autorisez les notifications, l’écran verrouillé, les bannières et les sons.',
      )
    : el(
        'ol',
        { className: 'steps' },
        ...[
          'Appui long sur l’icône Communication > Infos sur l’appli > Notifications : tout autoriser, avec le son et l’affichage à l’écran.',
          'Au même endroit > Batterie : « Non restreinte ».',
          'Faites la même chose pour l’appli Chrome (Paramètres > Applications > Chrome).',
          'Vérifiez que le mode Ne pas déranger est coupé.',
        ].map((t) => el('li', {}, t)),
      );
function knowUI() {
  const k = new Set(knows()),
    bx = Object.entries(RL).map(([l, n]) =>
      el('input', {
        type: 'checkbox',
        value: l,
        checked: k.has(l),
        disabled: l === ul,
        onchange: () => {
          setConf(
            'sait',
            bx
              .filter((b) => b.checked && b.value !== ul)
              .map((b) => b.value)
              .join(','),
          );
          sendLangs();
          drawMsgs();
        },
      }),
    );
  show(
    el('h2', {}, 'Langues que je comprends'),
    el('p', { style: 'margin:0' }, 'Les messages dans ces langues ne sont jamais traduits.'),
    ...bx.map((b) => el('label', { className: 'ck' }, el('span', {}, brut(RL[b.value])), b)),
    el('button', { className: 'go', onclick: close }, 'OK'),
  );
}
function sendLangs() {
  if (!api.setLangs) return;
  const v = ul + ':' + knows().join(',');
  if (conf('uls', '') === v) return;
  api
    .setLangs(ul, knows())
    .then(() => setConf('uls', v))
    .catch((e) => console.error(e));
}
async function notifTest() {
  const t0 = Date.now() - 3000,
    P = el('p', { style: 'margin:0', ariaLive: 'polite' }, 'Envoi…'),
    adv = el('div', { style: 'display:grid;gap:12px' });
  show(el('h2', {}, 'Test des notifications'), P, adv);
  const box = $('box').firstChild,
    here = () => $('dlg').open && $('box').firstChild === box;
  let d;
  try {
    await subscribe();
    d = await api.testPush();
  } catch (e) {
    console.error(e);
  }
  if (!here()) return;
  if (!d?.ok) {
    P.textContent =
      'Ce téléphone n’est pas inscrit. Coupez puis réactivez « Notifications » dans les Réglages.';
    return;
  }
  P.textContent =
    'Verrouillez votre téléphone maintenant. La notification arrive dans 8 secondes, puis revenez ici.';
  for (let i = 0; i < 40; i++) {
    await new Promise((y) => setTimeout(y, 2000));
    if (!here()) return;
    if (document.hidden) continue;
    let l = [];
    try {
      l = await api.pushLog();
    } catch {}
    const x = l.find((k) => k.kind === 'test' && new Date(k.sent) > t0);
    if (x?.shown) {
      P.textContent =
        '✅ Votre téléphone a reçu la notification' +
        (/^ok/.test(x.note || '') ? '.' : ', mais il a refusé de l’afficher.');
      adv.replaceChildren(
        el(
          'p',
          { style: 'margin:0' },
          'Vous ne l’avez ni vue ni entendue ? Le réglage est dans le téléphone :',
        ),
        PHONE(),
      );
      return;
    }
    if (x && Date.now() - new Date(x.sent) > 25e3) {
      P.textContent =
        x.code >= 200 && x.code < 300
          ? '⚠️ Notification envoyée, mais pas reçue par ce téléphone.'
          : '⚠️ L’envoi a échoué (code ' + x.code + '). Coupez puis réactivez « Notifications ».';
      adv.replaceChildren(PHONE());
      return;
    }
  }
}
async function disable() {
  pushed = false;
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (s) {
    await api.dropPush(s.endpoint);
    await s.unsubscribe();
  }
}
const beat = () => {
  if (me && api.beat) api.beat(!document.hidden).catch(() => {});
};
setInterval(() => {
  if (!document.hidden) beat();
}, 1e4);
const flag = (k) => {
    try {
      return localStorage[k];
    } catch {}
  },
  mark = (k) => {
    try {
      localStorage[k] = 1;
    } catch {}
  };
let bip = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  bip = e;
  if (me) tips();
});
addEventListener('appinstalled', () => {
  bip = null;
  tips();
});
async function install() {
  if (bip) {
    bip.prompt();
    await bip.userChoice.catch(() => {});
    bip = null;
    return tips();
  }
  show(
    el('h2', {}, 'Installer l’app'),
    el(
      'ol',
      { className: 'steps' },
      el('li', {}, 'Touchez Partager, le carré avec une flèche vers le haut, en bas de Safari.'),
      el('li', {}, 'Faites défiler et choisissez « Sur l’écran d’accueil », puis « Ajouter ».'),
      el(
        'li',
        {},
        'Ouvrez Communication depuis sa nouvelle icône et reconnectez-vous une fois, avec le même compte.',
      ),
    ),
    el('p', { style: 'margin:0' }, 'Ensuite, l’app se souvient de vous.'),
    el('button', { className: 'go', onclick: close }, 'Compris'),
  );
}
let late = false,
  newv = false,
  vt = Date.now();
async function checkV(back) {
  if (DEMO || Date.now() - vt < (back ? 15e3 : 12e4)) return;
  vt = Date.now();
  try {
    const r = await fetch('version.txt?' + vt, { cache: 'no-store' });
    if (!r.ok) return;
    const v = (await r.text()).trim();
    if (!/^\d+$/.test(v) || +v <= +APPV) return;
    if (back && calm()) return renew(v);
    if (!newv) {
      newv = true;
      tips();
    }
  } catch {}
}
// Mise à jour automatique au retour dans l'app, seulement si rien n'est en cours
const calm = () =>
  !call &&
  !mr &&
  !dc &&
  !ctx &&
  !selM &&
  !$('dlg').open &&
  !$('txt').value.trim() &&
  !Object.values(drafts).some((t) => t?.trim()) &&
  ['cm', 'mv', 'sv', 'rec', 'abm'].every((i) => $(i).hidden);
function renew(v) {
  try {
    if (sessionStorage.upd === v) {
      if (!newv) {
        newv = true;
        tips();
      }
      return;
    }
    sessionStorage.upd = v;
    history.replaceState(null, '', location.pathname + (cur ? '#r=' + cur : ''));
  } catch {
    return;
  }
  location.reload();
}
setInterval(() => {
  if (!document.hidden && me) checkV();
}, 6e4);
const aiSkip = new Set();
function tips() {
  const t = [];
  for (const q of aiSt.reqs.filter((q) => !aiSkip.has(q.id)))
    t.push(
      el(
        'div',
        { className: 'tip' },
        el('p', {}, brut(q.name), ' ', el('span', {}, 'demande l’accès à Claude')),
        el(
          'div',
          { className: 'flex' },
          el(
            'button',
            {
              className: 'go',
              onclick: async (e) => {
                e.target.disabled = true;
                try {
                  await api.aiUser(q.id, true);
                  toast('Claude activé pour ' + q.name);
                  aiState();
                } catch (x) {
                  e.target.disabled = false;
                  oops(x);
                }
              },
            },
            'Activer',
          ),
          el(
            'button',
            {
              className: 'alt',
              onclick: () => {
                aiSkip.add(q.id);
                tips();
              },
            },
            'Plus tard',
          ),
        ),
      ),
    );
  if (admin && late)
    t.push(
      el(
        'div',
        { className: 'tip' },
        el('p', {}, 'La sauvegarde hebdomadaire n’a pas fonctionné depuis plus de 9 jours.'),
        el(
          'button',
          {
            className: 'alt',
            onclick: () => {
              late = false;
              tips();
              backupUI();
            },
          },
          'Voir',
        ),
      ),
    );
  if (newv)
    t.push(
      el(
        'div',
        { className: 'tip' },
        el('p', {}, 'Une nouvelle version de l’app est disponible.'),
        el('button', { className: 'go', onclick: () => location.reload() }, 'Actualiser'),
      ),
    );
  else if (!DEMO && !APP && (IOS || bip) && !flag('notip'))
    t.push(
      el(
        'div',
        { className: 'tip' },
        el('p', {}, 'Installez l’app sur votre écran d’accueil pour recevoir les notifications.'),
        el(
          'div',
          { className: 'flex' },
          el('button', { className: 'go', onclick: install }, 'Installer'),
          el(
            'button',
            {
              className: 'alt',
              onclick: () => {
                mark('notip');
                tips();
              },
            },
            'Plus tard',
          ),
        ),
      ),
    );
  else if (canPush() && Notification.permission === 'default' && !flag('nopush'))
    t.push(
      el(
        'div',
        { className: 'tip' },
        el('p', {}, 'Soyez prévenu quand un proche vous écrit.'),
        el(
          'div',
          { className: 'flex' },
          el('button', { className: 'go', onclick: enable }, 'Activer'),
          el(
            'button',
            {
              className: 'alt',
              onclick: () => {
                mark('nopush');
                tips();
              },
            },
            'Plus tard',
          ),
        ),
      ),
    );
  $('tips').replaceChildren(...t);
}
