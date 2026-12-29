// ---------- Deux espaces : assisté (une IA peut aider) ou privé (chiffré, sans IA) ----------
const isDuo = (r) => !!r && !r.private && !r.is_group && !bots.has(other(r));
const pvOf = (r) => rooms.find((x) => x.private && other(x) === other(r));
// Le cadenas : ouvre la conversation privée, ou propose de la créer
function pvAsk(r) {
  const p = pvOf(r);
  if (p) {
    close();
    return open(p.id);
  }
  show(
    el('h2', {}, 'Passer en privé avec ' + nm(other(r))),
    pvP(
      'Une conversation séparée, chiffrée de bout en bout. Aucune IA de l’app ne peut la lire, ni la personne qui gère l’app.',
    ),
    pvP('Les messages déjà écrits restent ici, dans la conversation ordinaire.'),
    el('button', { className: 'go', onclick: () => pvStart(other(r)) }, '🔒 Passer en privé'),
    el('button', { className: 'alt', onclick: close }, 'Annuler'),
  );
}
const DEUX = () => [
  el(
    'div',
    { className: 'esp' },
    el('b', {}, mcp.open ? '✦ Assistée' : 'Ordinaire'),
    el(
      'span',
      {},
      mcp.open
        ? 'Vos conversations habituelles. L’IA d’un participant peut les lire, messages passés compris, pour l’aider. Elle ne lit un groupe que si quelqu’un l’y ajoute, et seulement à partir de là. Ce qu’elle lit est transmis à Anthropic. Pour refuser : Réglages, « Claude lit mes messages ».'
        : 'Vos conversations habituelles et les groupes. Aucune IA ne les lit d’elle-même. Claude voit seulement ce que quelqu’un lui demande de traduire, de résumer ou d’examiner.',
    ),
  ),
  el(
    'div',
    { className: 'esp pvx' },
    el('b', {}, '🔒 Privée'),
    el(
      'span',
      {},
      'À deux, chiffrée de bout en bout. Aucune IA de l’app ne peut la lire, ni la personne qui gère l’app. Pour un sujet confidentiel, touchez le cadenas en haut de la conversation.',
    ),
  ),
  el('small', {}, 'Les groupes n’ont pas encore de version privée.'),
];
function twoUI() {
  show(
    el('h2', {}, 'Deux espaces, une règle'),
    pvP(
      mcp.open
        ? 'Ce qui est confidentiel va dans une conversation privée. Pour le reste, l’IA peut vous aider.'
        : 'Ce qui est confidentiel va dans une conversation privée.',
    ),
    ...DEUX(),
    el(
      'button',
      {
        className: 'go',
        onclick: () => {
          mark('deux');
          close();
        },
      },
      'J’ai compris',
    ),
  );
}
// Montré une fois à chacun, sans couper une autre fenêtre ni un appel
function twoOnce() {
  if (flag('deux') || !api.mkPriv) return;
  if ($('dlg').open || call || cur) return void setTimeout(twoOnce, 4000);
  twoUI();
}
// Rappel de la règle au début de chaque conversation
const espCard = (r) =>
  // Une fois la règle comprise, l'étiquette sous le nom suffit
  !api.mkPriv || flag('deux') || (!mcp.open && !r.private) || (!r.private && !r.is_group && !isDuo(r))
    ? null
    : el(
        'button',
        { className: 'espc', onclick: twoUI },
        r.private
          ? '🔒 Conversation privée. Chiffrée de bout en bout, aucune IA de l’app n’y a accès.'
          : r.is_group && !r.reads[ai]
            ? 'Claude n’est pas dans ce groupe : il ne le lit pas.'
            : sansIA(r) && !r.is_group
              ? 'Claude ne lit pas cette conversation.'
              : '✦ Conversation assistée. L’IA d’un participant peut la lire pour l’aider.',
        r.private || r.is_group ? null : el('i', {}, 'Sujet confidentiel ? Touchez le cadenas en haut.'),
      );
$('cp').onclick = () => {
  const r = rooms.find((x) => x.id === cur);
  if (isDuo(r)) pvAsk(r);
};
