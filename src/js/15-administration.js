// ---------- Administration de Claude ----------
const usd = (v) => {
  v = +v;
  return (v && v < 0.01 ? v.toFixed(4) : v.toFixed(2)).replace('.', ',') + ' $';
};
const resetLink = (u) => {
  let sure = false;
  return el(
    'button',
    {
      className: 'alt',
      style: 'flex:none;min-height:44px;padding:8px 12px;font-size:14px',
      ariaLabel: 'Nouveau mot de passe pour ' + u.name,
      onclick: async (e) => {
        e.preventDefault();
        if (!sure) {
          sure = true;
          e.target.textContent = 'Confirmer';
          return;
        }
        try {
          const d = await api.account({ action: 'reset', user: u.id });
          if (!d?.token) return toast('Impossible de créer le lien.');
          const url = HERE + '#p=' + d.token,
            text =
              'Voici ton lien pour choisir un nouveau mot de passe sur Communication. Il ne sert qu’une fois et expire vite :\n' +
              url;
          show(
            el('h2', {}, 'Lien pour ' + d.name),
            el(
              'p',
              { style: 'margin:0' },
              'Envoyez-le uniquement à cette personne : il donne accès à son compte.',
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
                'Envoyer',
              ),
            el(
              'button',
              {
                className: 'alt',
                onclick: () =>
                  navigator.clipboard
                    .writeText(text)
                    .then(() => toast('Lien copié'))
                    .catch(() => toast('Copie impossible')),
              },
              'Copier le lien',
            ),
          );
        } catch (x) {
          oops(x);
        }
      },
    },
    'Mot de passe',
  );
};
async function accessUI() {
  let a;
  try {
    a = await api.aiStats();
  } catch (e) {
    return oops(e);
  }
  show(
    el('h2', {}, 'Mots de passe oubliés'),
    el('p', { style: 'margin:0' }, 'Créez un lien pour une personne qui a perdu son mot de passe.'),
    ...a.users
      .filter((u) => u.id !== me)
      .map((u) =>
        el(
          'div',
          { className: 'ln' },
          av(u.name, false, u.id),
          el('span', { style: 'flex:1' }, u.name),
          resetLink(u),
        ),
      ),
    a.users.length < 2 && el('p', { style: 'margin:0' }, 'Aucune autre personne inscrite pour le moment.'),
  );
}
function passUI() {
  const p = el('input', {
    type: 'password',
    minLength: 8,
    autocomplete: 'new-password',
    ariaLabel: 'Nouveau mot de passe',
    placeholder: '8 caractères minimum',
  });
  show(
    el('h2', {}, 'Changer mon mot de passe'),
    p,
    el(
      'button',
      {
        className: 'go',
        onclick: async () => {
          if (p.value.length < 8) return toast('8 caractères minimum.');
          try {
            await api.pass(p.value);
            close();
            toast('Mot de passe changé');
          } catch (e) {
            /same|different/i.test(e?.message)
              ? toast('Choisissez un mot de passe différent de l’actuel.')
              : oops(e);
          }
        },
      },
      'Enregistrer',
    ),
  );
}
function deleteUI() {
  const i = el('input', {
    autocapitalize: 'characters',
    autocomplete: 'off',
    ariaLabel: 'Écrivez SUPPRIMER',
    placeholder: 'SUPPRIMER',
  });
  show(
    el('h2', {}, 'Supprimer mon compte'),
    el(
      'p',
      { style: 'margin:0' },
      'Votre profil, vos statuts et vos messages seront supprimés, ainsi que vos conversations à deux, y compris chez vos contacts. Impossible de revenir en arrière.',
    ),
    el('p', { style: 'margin:0' }, 'Pour confirmer, écrivez SUPPRIMER.'),
    i,
    el(
      'button',
      {
        className: 'alt err',
        onclick: async (e) => {
          if (i.value.trim().toUpperCase() !== 'SUPPRIMER') return toast('Écrivez SUPPRIMER pour confirmer.');
          e.target.disabled = true;
          try {
            if (pushed) await disable().catch(() => {});
            const d = await api.account({ action: 'delete', confirm: 'SUPPRIMER' });
            if (d?.ok) {
              await waWipe().catch(() => {});
              await api.bye();
              return;
            }
            e.target.disabled = false;
            toast(
              d?.error === 'admin'
                ? 'Le compte administrateur ne peut pas être supprimé ici.'
                : 'La suppression a échoué. Réessayez.',
            );
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Supprimer définitivement',
    ),
    el('button', { className: 'alt', onclick: close }, 'Annuler'),
  );
}
async function adminUI() {
  let a;
  try {
    a = await api.aiStats();
  } catch (e) {
    return oops(e);
  }
  const d = el('input', {
      type: 'number',
      min: 0,
      max: 1000,
      step: 1,
      value: a.per_day,
      inputMode: 'numeric',
    }),
    b = el('input', { type: 'number', min: 0, max: 1000, step: 0.5, value: a.budget, inputMode: 'decimal' });
  const save = async (on) => {
    const p = Math.round(+d.value),
      m = +b.value;
    if (!(p >= 0 && p <= 1000 && m >= 0 && m <= 1000)) return toast('Valeurs entre 0 et 1000.');
    try {
      await api.aiSet(on, p, m);
      a.enabled = on;
      a.budget = m;
      toast('Réglages enregistrés');
    } catch (e) {
      oops(e);
    }
  };
  const n = a.users.reduce((x, u) => x + +u.n, 0);
  show(
    el('h2', {}, 'Claude : usage et coût'),
    el(
      'div',
      { className: 'kpi' },
      el('div', {}, el('b', {}, usd(a.month)), 'ce mois, sur ' + usd(a.budget)),
      el('div', {}, el('b', {}, String(n)), 'questions ce mois'),
    ),
    el(
      'div',
      { className: 'bar' },
      el('i', { style: 'width:' + Math.min(100, a.budget > 0 ? (a.month / a.budget) * 100 : 100) + '%' }),
    ),
    togg('Claude activé pour tous', a.enabled, save),
    el(
      'div',
      { className: 'flex' },
      el('label', {}, 'Questions par jour et personne', d),
      el('label', {}, 'Budget mensuel ($)', b),
    ),
    el('button', { className: 'go', onclick: () => save(a.enabled) }, 'Enregistrer'),
    el(
      'small',
      {},
      'Claude est coupé à l’inscription : activez-le ici, personne par personne. Chacun est limité à ' +
        usd(a.per_user ?? 1) +
        ' par mois, sauf vous.',
    ),
    el('div', { className: 'sec', style: 'margin-left:0' }, 'Par personne, ce mois'),
    ...a.users.map((u) =>
      el(
        'label',
        { className: 'ck' },
        av(u.name, false, u.id),
        el(
          'span',
          {},
          u.name,
          el(
            'small',
            { style: 'display:block;color:var(--dim);font-size:14px' },
            (u.asked ? 'demande Claude · ' : '') +
              u.n +
              ' questions · ' +
              usd(u.month) +
              (+u.today ? ' · ' + u.today + ' aujourd’hui' : ''),
          ),
        ),
        el('input', {
          type: 'checkbox',
          className: 'tg',
          checked: u.enabled,
          ariaLabel: 'Claude activé pour ' + u.name,
          onchange: (e) => {
            const v = e.target.checked;
            api
              .aiUser(u.id, v)
              .then(() => {
                toast('Claude ' + (v ? 'activé' : 'désactivé') + ' pour ' + u.name);
                aiState();
              })
              .catch((x) => {
                e.target.checked = !v;
                oops(x);
              });
          },
        }),
      ),
    ),
    el(
      'small',
      {},
      'Vous voyez les compteurs, pas les conversations. Conversation avec Sonnet 5.6 (environ 1 à 5 centimes par question, recherche web comprise), petits outils avec Haiku 5.5. Coût calculé aux tarifs publics ; la facture de la Console Claude fait foi.',
    ),
  );
}
