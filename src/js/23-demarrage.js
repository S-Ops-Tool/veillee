// ---------- Démarrage ----------
const useInv = async () => {
  const c = inv;
  inv = null;
  try {
    delete localStorage.inv;
  } catch {}
  try {
    const id = await api.redeem?.(c, uname);
    if (id) setTimeout(() => open(id), 600);
  } catch (e) {
    if (!/invalid invite/.test(e?.message)) console.error(e);
  }
};
// Compte Google sans profil : il faut une invitation
async function join() {
  const go = async (c) => {
    await api.redeem(c, uname);
    inv = null;
    try {
      delete localStorage.inv;
    } catch {}
    $('inst').hidden = true;
    start(me);
  };
  if (inv)
    try {
      return await go(inv);
    } catch (e) {
      console.error(e);
    }
  const i = el('input', {
      autocapitalize: 'none',
      autocomplete: 'off',
      ariaLabel: 'Code d’invitation',
      value: inv || '',
    }),
    er = el('p', { className: 'err' });
  $('auth').hidden = false;
  document.querySelector('#auth form').hidden = true;
  $('inst').hidden = false;
  $('inst').replaceChildren(
    el('h2', {}, 'Votre invitation'),
    el(
      'p',
      { style: 'margin:0' },
      'Rouvrez le lien reçu, ou saisissez le code qui se trouve à la fin du lien.',
    ),
    i,
    er,
    el(
      'button',
      {
        className: 'go',
        onclick: async () => {
          er.textContent = '';
          try {
            await go(i.value);
          } catch {
            er.textContent = 'Code incorrect, expiré ou déjà utilisé.';
          }
        },
      },
      'Continuer',
    ),
    out || '',
  );
}
async function start(uid) {
  me = uid;
  await lgReady;
  $('auth').hidden = true;
  try {
    people = await api.people();
    if (!people[me]) return join();
    if (inv) await useInv();
    $('meb').replaceChildren(av(people[me] || '?', false, me));
    await aiState();
    await loadRooms();
  } catch (e) {
    oops(e);
  }
  $('alb').hidden = !api.album;
  sendLangs();
  api.listen();
  beat();
  tips();
  if (shared && !h0) {
    h0 = true;
    shareUI(shared);
  }
  api
    .pushHide?.(null)
    .then((v) => {
      phide = v;
      if (tab === 'me') drawTab();
    })
    .catch((e) => console.error(e));
  Promise.all([api.blocks?.(), api.isAdmin?.()])
    .then(([b, a]) => {
      blocks = b || [];
      admin = !!a;
      if (tab === 'me') drawTab();
      if (admin && api.backup)
        api
          .backup()
          .then((x) => {
            if (x?.at && Date.now() - new Date(x.at) > 9 * 864e5) {
              late = true;
              tips();
            }
          })
          .catch(() => {});
    })
    .catch((e) => console.error(e));
  const mcpWait = !!mcpAsk;
  if (mcpAsk) {
    const a = mcpAsk;
    mcpAsk = null;
    mcpConsent(a);
  } else {
    loadMcp();
    if (!DEMO) setTimeout(twoOnce, 1500);
  }
  loadStat();
  incoming();
  setTimeout(relais, 4000);
  if (IOS && !APP && !DEMO && !flag('guide') && !$('dlg').open && !mcpWait) {
    mark('guide');
    install();
  }
  if (canPush() && Notification.permission === 'granted' && !flag('nopush'))
    subscribe().catch((e) => console.error(e));
  const h = first.match(/^#r=([0-9a-f-]{36})$/);
  if (h && rooms.some((r) => r.id === h[1])) open(h[1]);
}
navigator.serviceWorker?.addEventListener('message', async (e) => {
  const id = e.data?.room;
  if (!id || !me) return;
  if (!rooms.some((r) => r.id === id)) await loadRooms();
  if (rooms.some((r) => r.id === id)) open(id);
});
document.addEventListener('visibilitychange', () => {
  beat();
  if (!document.hidden && me) {
    refresh();
    loadMcp();
    aiState();
    checkV(true);
  }
});
{
  const q = el(
    'select',
    {
      ariaLabel: 'Langue de l’app',
      className: 'lgs',
      onchange: (e) => {
        try {
          localStorage.ul = e.target.value;
        } catch {}
        location.reload();
      },
    },
    ...Object.entries(ULS).map(([k, v]) => el('option', { value: k, selected: k === ul }, v)),
  );
  $('auth').append(q);
}
const first = location.hash,
  shp = new URLSearchParams(location.search),
  shared = [shp.get('title'), shp.get('text'), shp.get('url')]
    .filter((x, i, a) => x && a.findIndex((y) => y && y.includes(x)) === i)
    .join(' ')
    .slice(0, 3000);
if (shared)
  try {
    history.replaceState(null, '', location.pathname + location.hash);
  } catch {}
let inv = (first.match(/^#i=([a-z0-9]{6,20})$/i) || [])[1];
try {
  if (inv) localStorage.inv = inv;
  else inv = localStorage.inv;
} catch {}
if (first)
  try {
    history.replaceState(null, '', '#');
  } catch {}
if (DEMO) {
  $('demo').hidden = false;
  api = prive(fake());
  start('me');
} else {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  s.onerror = () => oops('supabase-js');
  s.onload = async () => {
    const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { detectSessionInUrl: false, flowType: 'pkce' },
    });
    api = prive(real(sb));
    out = el(
      'button',
      {
        className: 'alt err',
        onclick: async () => {
          if (pushed) await disable().catch(() => {});
          await sb.auth.signOut({ scope: 'local' });
          location.reload();
        },
      },
      'Se déconnecter',
    );
    const qs = new URLSearchParams(location.search);
    mcpAsk = mcpRead(qs);
    let gerr = '';
    if (qs.has('code') || qs.has('error')) {
      if (qs.get('code')) {
        const { error } = await sb.auth.exchangeCodeForSession(qs.get('code'));
        if (error) gerr = 'La connexion Google a échoué. Réessayez.';
      } else gerr = 'Connexion Google annulée.';
      try {
        history.replaceState(null, '', HERE);
      } catch {}
    }
    const tok = (first.match(/^#p=([\w-]{10,200})$/) || [])[1];
    if (tok) {
      $('auth').hidden = false;
      document.querySelector('#auth form').hidden = true;
      $('inst').hidden = false;
      const p = el('input', {
          type: 'password',
          minLength: 8,
          autocomplete: 'new-password',
          ariaLabel: 'Nouveau mot de passe',
        }),
        er = el('p', { className: 'err' });
      let good = false;
      return $('inst').replaceChildren(
        el('h2', {}, 'Nouveau mot de passe'),
        el(
          'p',
          { style: 'margin:0' },
          '8 caractères minimum. Utilisez-le ensuite pour vous connecter dans l’app.',
        ),
        p,
        er,
        el(
          'button',
          {
            className: 'go',
            onclick: async (e) => {
              er.textContent = '';
              if (p.value.length < 8) return (er.textContent = '8 caractères minimum.');
              e.target.disabled = true;
              if (!good) {
                const { error } = await sb.auth.verifyOtp({ token_hash: tok, type: 'recovery' });
                if (error) {
                  e.target.disabled = false;
                  return (er.textContent = 'Ce lien a expiré ou a déjà servi. Demandez-en un nouveau.');
                }
                good = true;
              }
              const { data: d, error } = await sb.auth.updateUser({ password: p.value });
              e.target.disabled = false;
              if (error)
                return (er.textContent = /same|different/i.test(error.message)
                  ? 'Choisissez un mot de passe différent de l’ancien.'
                  : 'Mot de passe refusé. Essayez-en un autre.');
              $('inst').hidden = true;
              start(d.user.id);
            },
          },
          'Enregistrer',
        ),
      );
    }
    const { data } = await sb.auth.getSession();
    if (data.session) {
      const m = data.session.user.user_metadata || {};
      uname = String(m.given_name || m.name || '').split(' ')[0];
      return start(data.session.user.id);
    }
    $('fpw').onclick = () =>
      show(
        el('h2', {}, 'Mot de passe oublié'),
        el(
          'p',
          { style: 'margin:0' },
          'Demandez un nouveau lien à la personne qui gère l’app. Elle peut vous l’envoyer en quelques secondes, par SMS par exemple. Vous choisirez alors un nouveau mot de passe.',
        ),
        !$('gg').hidden &&
          el(
            'p',
            { style: 'margin:0' },
            'Si vous vous êtes inscrit avec Google, utilisez « Continuer avec Google ».',
          ),
        el('button', { className: 'go', onclick: close }, 'Compris'),
      );
    let up = false;
    $('auth').hidden = false;
    $('aerr').textContent = gerr;
    const hint = (t) => {
      $('hint').hidden = !t;
      $('hint').textContent = t;
    };
    hint(
      mcpAsk
        ? 'Connectez-vous pour brancher Claude sur vos conversations.'
        : inv
          ? 'Un proche vous invite. Créez votre compte pour lui écrire.'
          : APP
            ? 'Utilisez le même compte que lors de votre inscription.'
            : '',
    );
    fetch(SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: SUPABASE_KEY } })
      .then((r) => r.json())
      .then((j) => {
        $('gg').hidden = $('gor').hidden = !j.external?.google;
      })
      .catch(() => {});
    $('gg').onclick = async () => {
      const { error } = await sb.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: HERE, queryParams: { prompt: 'select_account' } },
      });
      if (error) $('aerr').textContent = 'Google ne répond pas. Réessayez.';
    };
    $('asw').onclick = () => {
      up = !up;
      document.querySelectorAll('.su').forEach((e) => {
        e.hidden = !up;
        e.querySelector('input').required = up;
      });
      $('fpw').hidden = up;
      $('ah').textContent = up ? 'Créer mon compte' : 'Connexion';
      $('asw').textContent = up ? 'J’ai déjà un compte' : 'Créer mon compte';
      $('apass').autocomplete = up ? 'new-password' : 'current-password';
      $('aerr').textContent = '';
    };
    if (inv) {
      $('acode').value = inv;
      $('asw').click();
    }
    document.querySelector('#auth form').onsubmit = async (e) => {
      e.preventDefault();
      $('aerr').textContent = '';
      const email = $('amail').value.trim(),
        password = $('apass').value;
      const { data, error } = up
        ? await sb.auth.signUp({
            email,
            password,
            options: { data: { name: $('aname').value.trim(), invite: $('acode').value.trim() } },
          })
        : await sb.auth.signInWithPassword({ email, password });
      if (error)
        $('aerr').textContent = /Database error/i.test(error.message)
          ? 'Code d’invitation incorrect, expiré ou déjà utilisé.'
          : /Invalid login/i.test(error.message)
            ? 'E-mail ou mot de passe incorrect.'
            : /already/i.test(error.message)
              ? 'Ce compte existe déjà : connectez-vous.'
              : error.message;
      else if (!data.session)
        $('aerr').textContent =
          'Compte créé, mais la confirmation par e-mail est encore activée dans Supabase.';
      else {
        if (up) {
          inv = null;
          try {
            delete localStorage.inv;
          } catch {}
        }
        start(data.session.user.id);
      }
    };
  };
  document.head.append(s);
  navigator.serviceWorker?.register('sw.js').catch(() => {});
}
