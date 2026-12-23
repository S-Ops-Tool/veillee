// ---------- Sauvegarde : la clé privée est créée ici et n'est jamais envoyée ----------
const b64u = (u) =>
    btoa(String.fromCharCode(...u))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''),
  raw = (x) => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function backupUI() {
  let b;
  try {
    b = await api.backup();
  } catch (e) {
    return oops(e);
  }
  const make = async () => {
    const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']),
      j = await crypto.subtle.exportKey('jwk', k.privateKey),
      x = raw(j.x),
      y = raw(j.y),
      d = raw(j.d),
      all = new Uint8Array(96);
    all.set(d);
    all.set(x, 32);
    all.set(y, 64);
    const pub = new Uint8Array(65);
    pub[0] = 4;
    pub.set(x, 1);
    pub.set(y, 33);
    const secret = 'COM-' + b64u(all),
      i = el('input', {
        autocapitalize: 'none',
        autocomplete: 'off',
        ariaLabel: 'Collez la clé',
        placeholder: 'Collez la clé ici',
      });
    show(
      el('h2', {}, 'Votre clé de sauvegarde'),
      el(
        'p',
        { style: 'margin:0' },
        '1. Copiez cette clé et enregistrez-la dans l’app Mots de passe de votre iPhone. Sans elle, les sauvegardes sont illisibles, pour toujours.',
      ),
      el(
        'div',
        { className: 'code', style: 'font-size:14px;letter-spacing:0;overflow-wrap:anywhere' },
        secret,
      ),
      el(
        'button',
        {
          className: 'go',
          onclick: () =>
            navigator.clipboard
              .writeText(secret)
              .then(() => toast('Clé copiée'))
              .catch(() => toast('Copie impossible')),
        },
        'Copier la clé',
      ),
      el('p', { style: 'margin:0' }, '2. Pour vérifier, recopiez-la depuis Mots de passe et collez-la ici.'),
      i,
      el(
        'button',
        {
          className: 'alt',
          onclick: async () => {
            if (i.value.trim() !== secret) return toast('La clé ne correspond pas.');
            try {
              await api.backup(b64u(pub));
              close();
              toast('Clé vérifiée. La sauvegarde est prête.');
            } catch (e) {
              oops(e);
            }
          },
        },
        'Vérifier et activer',
      ),
      el('small', {}, 'Ne l’envoyez à personne, pas même à Claude.'),
    );
  };
  let sure = false;
  show(
    el('h2', {}, 'Sauvegarde'),
    el(
      'p',
      { style: 'margin:0' },
      b.key
        ? b.at
          ? 'Dernière sauvegarde : ' +
            new Date(b.at).toLocaleString(LOC, { dateStyle: 'long', timeStyle: 'short' }) +
            '.'
          : 'Clé activée. Aucune sauvegarde pour le moment.'
        : 'Chaque semaine, une copie chiffrée des messages, contacts, groupes et photos, conservée quatre semaines. Vous seul pourrez la lire.',
    ),
    el(
      'button',
      {
        className: b.key ? 'alt' : 'go',
        onclick: (e) => {
          if (b.key && !sure) {
            sure = true;
            e.target.textContent = 'Confirmer : les prochaines copies exigeront la nouvelle clé';
            return;
          }
          make().catch(oops);
        },
      },
      b.key ? 'Remplacer la clé' : 'Créer ma clé',
    ),
  );
}
