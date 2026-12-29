// ---------- Connecteur : une IA extérieure lit les conversations ordinaires et prépare des brouillons ----------
let mcp = { allowed: false, drafts: {} },
  mcpAsk = null;
const MCPU = 'https://smyxuhstcweeupmajjif.supabase.co/functions/v1/connecteur',
  MCPR = ['https://claude.ai/api/mcp/auth_callback', 'https://claude.com/api/mcp/auth_callback'],
  PLUG = 'M9 3v5M15 3v5M6 8h12v3a6 6 0 01-12 0zM12 17v4',
  mcpL = (...t) =>
    el('ul', { style: 'margin:0;padding-left:20px;display:grid;gap:6px' }, ...t.map((x) => el('li', {}, x)));
// Demande venue de Claude, dans l'adresse de la page
function mcpRead(q) {
  if (q.get('response_type') !== 'code' || !q.has('client_id')) return null;
  const a = {
    to: q.get('redirect_uri'),
    state: q.get('state') || '',
    ch: q.get('code_challenge') || '',
  };
  a.ok =
    q.get('client_id') === 'claude' &&
    MCPR.includes(a.to) &&
    q.get('code_challenge_method') === 'S256' &&
    /^[\w-]{43}$/.test(a.ch) &&
    (!q.get('resource') || q.get('resource').replace(/\/$/, '') === MCPU) &&
    top === self;
  return a;
}
const mcpBack = (a, o) => {
  const u = new URL(a.to);
  for (const [k, v] of Object.entries({ ...o, ...(a.state ? { state: a.state } : {}) }))
    u.searchParams.set(k, v);
  location.assign(u.href);
};
async function loadMcp() {
  if (!api.mcpState) return;
  try {
    mcp = (await api.mcpState()) || mcp;
    if (tab === 'me') drawTab();
    drawRooms();
    if (cur) {
      mcpFill(cur);
      head();
      drawMsgs();
    }
  } catch (e) {
    console.error(e);
  }
}
// Une conversation à deux est fermée à Claude dès que l'une des deux personnes l'a demandé
const sansIA = (r) => !!mcp.closed || (!r.is_group && (mcp.closed_by || []).includes(other(r)));
function lireUI() {
  show(
    el('h2', {}, 'Claude et vos messages'),
    togg('Claude lit mes messages', !mcp.closed, async (v, i) => {
      try {
        await api.aiClose(!v);
        await loadMcp();
        head();
        toast(v ? 'Claude peut lire vos messages' : 'Claude ne lit plus vos messages');
      } catch (e) {
        i.checked = !v;
        oops(e);
      }
    }),
    pvP(
      'Désactivé : aucun Claude ne lit vos conversations à deux ni vos messages dans les groupes, pas même celui d’un proche.',
    ),
    el(
      'small',
      {},
      'Exceptions : ce que vous écrivez à Claude, et un message que quelqu’un lui demande de traduire ou d’examiner. Ce qu’il a déjà lu n’est pas effacé.',
    ),
  );
}
async function mcpConsent(a) {
  await loadMcp();
  try {
    history.replaceState(null, '', location.pathname);
  } catch {}
  if (!a.ok)
    return show(
      el('h2', {}, 'Demande refusée'),
      pvP('Cette demande de connexion est incorrecte. Recommencez depuis Claude.'),
      el('button', { className: 'go', onclick: close }, 'Fermer'),
    );
  if (!mcp.allowed)
    return show(
      el('h2', {}, 'Connecteur Claude'),
      pvP('Le connecteur n’est pas encore ouvert à votre compte.'),
      el('button', { className: 'go', onclick: () => mcpBack(a, { error: 'access_denied' }) }, 'Fermer'),
    );
  show(
    el('h2', {}, 'Autoriser Claude ?'),
    pvP('Votre Claude (claude.ai) pourra :'),
    mcpL(
      'lire et chercher dans vos conversations assistées ✦ et vos groupes',
      'préparer des brouillons, que vous relisez et envoyez vous-même',
    ),
    pvP('Il ne pourra pas :'),
    mcpL('voir vos conversations privées 🔒', 'envoyer, modifier ou supprimer un message'),
    pvP('Ce qu’il lit est transmis à Anthropic et reste dans votre discussion avec Claude.'),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          e.target.disabled = true;
          try {
            mcpBack(a, { code: await api.mcpCode(a.to, a.ch) });
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Autoriser',
    ),
    el('button', { className: 'alt', onclick: () => mcpBack(a, { error: 'access_denied' }) }, 'Refuser'),
  );
}
function mcpUI() {
  let sure = false;
  show(
    el('h2', {}, 'Connecteur Claude'),
    pvP(
      'Interrogez vos conversations depuis Claude : ce que vous avez promis, ce qui reste flou, une réponse à préparer.',
    ),
    mcp.since
      ? pvP('✓ Branché depuis le ' + new Date(mcp.since).toLocaleDateString(LOC))
      : pvP(
          'Ouvrez claude.ai/customize/connectors, touchez « + », puis « Ajouter un connecteur personnalisé ». Collez cette adresse :',
        ),
    mcp.used &&
      pvP(
        'Dernière utilisation : ' +
          new Date(mcp.used).toLocaleString(LOC, { dateStyle: 'short', timeStyle: 'short' }),
      ),
    !mcp.since && el('div', { className: 'code', style: 'font-size:14px;word-break:break-all' }, brut(MCPU)),
    !mcp.since && copyB(MCPU),
    pvP(
      'Claude lit vos conversations assistées ✦ et les groupes où il a été ajouté. Les conversations privées 🔒 lui restent fermées.',
    ),
    mcp.closed && pvP('En ce moment, il ne lit rien : « Claude lit mes messages » est désactivé.'),
    mcp.since &&
      el(
        'button',
        {
          className: 'alt err',
          onclick: async (e) => {
            if (!sure) {
              sure = true;
              e.target.textContent = 'Confirmer : débrancher Claude';
              return;
            }
            try {
              await api.mcpStop();
              close();
              await loadMcp();
              toast('Claude est débranché');
            } catch (x) {
              oops(x);
            }
          },
        },
        'Débrancher Claude',
      ),
  );
}
// Brouillon déposé par Claude : dans le champ s'il est vide, sinon proposé
function mcpFill(id) {
  const t = mcp.drafts[id];
  if (!t || cur !== id || ctx?.ed || $('txt').value === t) return;
  const put = () => {
    if (cur !== id) return;
    $('txt').value = t;
    size();
  };
  if (!$('txt').value.trim()) {
    put();
    toast('Brouillon préparé par Claude. Relisez-le avant de l’envoyer.');
  } else if (mcp.told !== t) {
    toast('Claude a préparé un brouillon.', 'Remplacer', put);
  }
  mcp.told = t;
}
function mcpDone(id) {
  if (!mcp.drafts[id]) return;
  delete mcp.drafts[id];
  api.mcpDone(id).catch((e) => console.error(e));
}
