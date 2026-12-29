// ---------- Invitations ----------
const contacts = () =>
  [...new Set(rooms.filter((r) => !r.is_group).map(other))]
    .filter((i) => people[i])
    .sort((a, b) => people[a].localeCompare(people[b]));
const HERE = location.origin + location.pathname;
async function invite() {
  if (!admin || !api.groupInv) return invite1();
  show(
    el('h2', {}, 'Inviter'),
    el('button', { className: 'go', onclick: inviteAll }, 'Un lien pour plusieurs personnes'),
    el('small', {}, 'À envoyer dans un groupe WhatsApp : chacun s’inscrit avec son e-mail.'),
    el('button', { className: 'alt', onclick: invite1 }, 'Un lien pour une seule personne'),
  );
}
async function inviteAll() {
  let i;
  try {
    i = await api.groupInv(false);
  } catch (e) {
    return oops(e);
  }
  const url = HERE + '#i=' + i.code,
    end = new Date(i.until).toLocaleDateString(LOC, { day: 'numeric', month: 'long' }),
    text = [
      T('J’ai créé Communication, une messagerie pour la famille. Voulez-vous la tester avec moi ?'),
      '',
      '1. ' + T('Ouvrez ce lien :') + ' ' + url,
      '2. ' + T('Créez votre compte : prénom, e-mail et un nouveau mot de passe à choisir.'),
      '3. ' +
        T(
          'Ajoutez l’app à l’écran d’accueil, ouvrez-la et reconnectez-vous : les notifications en ont besoin.',
        ),
      '',
      T(
        'Bon à savoir : mon assistant IA, Claude, peut lire nos conversations ordinaires. Le cadenas en haut d’une conversation à deux en ouvre une privée, qu’il ne lit pas.',
      ),
      '',
      T('Lien valable jusqu’au ' + end + '.'),
    ].join('\n');
  show(
    el('h2', {}, 'Lien pour la famille'),
    el(
      'p',
      { style: 'margin:0' },
      `Le même lien pour tous, jusqu’au ${end}. ${i.uses} inscription${i.uses > 1 ? 's' : ''} sur ${i.max} possibles. Toute personne qui a ce lien peut s’inscrire et vous écrire.`,
    ),
    navigator.share &&
      el(
        'button',
        {
          className: 'go',
          onclick: () =>
            navigator
              .share({ text })
              .then(close)
              .catch(() => {}),
        },
        'Envoyer le lien',
      ),
    el(
      'button',
      {
        className: 'alt',
        onclick: () =>
          navigator.clipboard
            .writeText(text)
            .then(() => toast('Invitation copiée'))
            .catch(() => toast('Copie impossible')),
      },
      'Copier l’invitation',
    ),
    el(
      'button',
      {
        className: 'alt err',
        onclick: () =>
          api
            .groupInv(true)
            .then(() => {
              close();
              toast('Lien désactivé. Les inscrits gardent leur compte.');
            })
            .catch(oops),
      },
      'Désactiver ce lien',
    ),
  );
}
async function invite1() {
  let c;
  try {
    c = await api.invite();
  } catch (e) {
    return /too_many/.test(e?.message) ? toast('Trop d’invitations en attente.') : oops(e);
  }
  const url = HERE + '#i=' + c,
    text =
      T('Rejoins-moi sur Communication, ma messagerie privée. Invitation personnelle, valable 14 jours :') +
      '\n' +
      url;
  show(
    el('h2', {}, 'Inviter un proche'),
    el(
      'p',
      { style: 'margin:0' },
      'Ce lien sert à une seule personne. Dès son inscription, votre conversation apparaît.',
    ),
    navigator.share &&
      el(
        'button',
        {
          className: 'go',
          onclick: () =>
            navigator
              .share({ text })
              .then(close)
              .catch(() => {}),
        },
        'Choisir un contact',
      ),
    el(
      'button',
      {
        className: 'alt',
        onclick: () =>
          navigator.clipboard
            .writeText(text)
            .then(() => toast('Invitation copiée'))
            .catch(() => toast('Copie impossible')),
      },
      'Copier l’invitation',
    ),
    el('div', { className: 'code' }, c),
  );
}
