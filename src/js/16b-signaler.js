// ---------- Signaler un problème ----------
// Les dernières erreurs techniques, sans aucun message ni prénom, pour comprendre ce qui a coincé
const errs = [];
const errAdd = (t) => {
  errs.push(new Date().toTimeString().slice(0, 8) + ' ' + String(t).slice(0, 160));
  if (errs.length > 6) errs.shift();
};
addEventListener('error', (e) => errAdd((e.message || 'erreur') + ' (ligne ' + (e.lineno || '?') + ')'));
addEventListener('unhandledrejection', (e) => errAdd(e.reason?.code || e.reason?.name || 'promesse refusée'));
function phone() {
  const u = navigator.userAgent,
    os = u.match(/(?:iPhone )?OS (\d+[_.]\d+)/) || u.match(/Android ([\d.]+)/);
  return {
    version: APPV,
    telephone:
      (/iPhone|iPad/.exec(u)?.[0] || (/Android/.test(u) ? 'Android' : 'Ordinateur')) +
      (os ? ' ' + os[1].replace('_', '.') : ''),
    navigateur:
      u
        .match(/(SamsungBrowser|Firefox|FxiOS|CriOS|EdgA?|Chrome|Version)\/[\d]+/)?.[0]
        ?.replace('Version', 'Safari') || '?',
    modele: u.match(/Android [\d.]+; ([^;)]+)/)?.[1] || '',
    installee: !!APP,
    notifications: window.Notification?.permission || 'absentes',
    ecran: innerWidth + '×' + innerHeight,
    langue: ul,
    reseau: navigator.onLine ? navigator.connection?.effectiveType || 'en ligne' : 'hors ligne',
    erreurs: errs.slice(),
  };
}
function reportUI() {
  const i = phone(),
    x = el('textarea', {
      className: 'ta',
      rows: 5,
      maxLength: 2000,
      placeholder: 'Qu’avez-vous fait, et que s’est-il passé ?',
      ariaLabel: 'Description du problème',
    });
  show(
    el('h2', {}, 'Signaler un problème'),
    x,
    el(
      'small',
      {},
      'Envoyé à la personne qui gère l’app, avec votre prénom et ces informations techniques :',
    ),
    el(
      'small',
      {},
      brut(
        ['version ' + i.version, i.telephone, i.modele, i.navigateur, i.reseau].filter(Boolean).join(' · '),
      ),
    ),
    el('small', {}, 'Vos messages et vos photos ne sont pas joints.'),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          const t = x.value.trim();
          if (!t) return toast('Décrivez le problème en quelques mots.');
          e.target.disabled = true;
          try {
            await api.report(t, i);
            close();
            toast('Merci, c’est envoyé.');
          } catch (z) {
            e.target.disabled = false;
            z?.message === 'too_many'
              ? toast('Trop de signalements aujourd’hui. Réessayez demain.')
              : oops(z);
          }
        },
      },
      'Envoyer',
    ),
  );
}
async function reportsUI() {
  let l;
  try {
    l = await api.reports();
  } catch (e) {
    return oops(e);
  }
  show(
    el('h2', {}, 'Problèmes signalés'),
    ...(l.length
      ? l.map((q) => {
          const r = rooms.find((r) => !r.is_group && !r.private && r.reads[q.u]),
            i = q.info || {};
          return el(
            'div',
            { className: 'rep' + (q.done ? ' fait' : '') },
            el('b', {}, brut(q.name + ' · ' + when(q.at))),
            el('p', { className: 'sx' }, q.text),
            el(
              'small',
              {},
              brut(
                [
                  'v' + i.version,
                  i.telephone,
                  i.modele,
                  i.navigateur,
                  i.installee ? 'app installée' : 'dans le navigateur',
                  'notifications ' + i.notifications,
                  i.reseau,
                  i.langue,
                ]
                  .filter(Boolean)
                  .join(' · '),
              ),
            ),
            ...(i.erreurs || []).map((t) => el('small', { style: 'display:block' }, brut(t))),
            el(
              'div',
              { className: 'flex' },
              el(
                'button',
                {
                  className: 'alt',
                  onclick: () => api.reportDone(q.id, !q.done).then(reportsUI).catch(oops),
                },
                q.done ? 'Rouvrir' : 'Marquer réglé',
              ),
              r && el('button', { className: 'alt', onclick: () => (close(), open(r.id)) }, 'Répondre'),
            ),
          );
        })
      : [el('p', { style: 'margin:0' }, 'Aucun problème signalé.')]),
  );
}
