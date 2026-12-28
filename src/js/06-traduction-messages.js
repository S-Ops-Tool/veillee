// ---------- Traduction à la lecture : les deux langues, l'une sous l'autre ----------
const trOf = (m, r) => {
  const l = r?.langs?.[me];
  return l && m.sender !== me
    ? ((t = m.translations?.find((t) => t.lang === l)) =>
        (t && !(t.src && knows().includes(t.src)) && t.text) || '')()
    : '';
};
const lastRx = () => msgs.findLast((m) => m.sender !== me && m.body && !m.polls)?.id;
function trView(m, r) {
  if (m.pv) return m.body ? rich(m.body, true) : '';
  if (m.body && sysT.test(m.body)) return rich(T(m.body).replace(/\n*À savoir/, '\n\nÀ savoir'));
  const t = trOf(m, r);
  if (!m.body) return t ? el('p', { className: 'sx' }, '🌐 ' + t) : '';
  return t
    ? el('div', {}, rich(t), el('div', { className: 'og' }, rich(m.body)))
    : trHint(m, r)
      ? el(
          'div',
          {},
          rich(m.body),
          el(
            'button',
            {
              className: 'tb vt',
              onclick: (e) => {
                e.stopPropagation();
                api
                  .roomLang(r.id, ul)
                  .then(loadRooms)
                  .then(() => {
                    toast('Traduction activée. Les messages reçus passent par Claude.');
                    return loadMsgs();
                  })
                  .catch(oops);
              },
            },
            '🌐 ',
            el('span', {}, 'Traduire ici'),
          ),
        )
      : rich(m.body);
}
const knows = () => [ul, ...conf('sait', '').split(',').filter(Boolean)],
  trHint = (m, r) => {
    if (!api.outils || !r || m.sender === me || r.langs?.[me] || m.id !== lastRx()) return false;
    const g = guess(m.body);
    return !!g && !knows().includes(g);
  };
const trTry = new Set();
async function autoTr() {
  const r = rooms.find((x) => x.id === cur),
    l = r?.langs?.[me];
  if (!l || !api.outils) return;
  const ids = msgs
    .filter(
      (m) =>
        m.sender !== me &&
        (m.body || m.transcript) &&
        !m.polls &&
        !m.expenses &&
        !(m.translations || []).some((t) => t.lang === l) &&
        !trTry.has(l + m.id) &&
        !knows().includes(guess(m.body || m.transcript)),
    )
    .slice(-20)
    .map((m) => m.id);
  if (!ids.length) return;
  ids.forEach((i) => trTry.add(l + i));
  try {
    const d = await api.outils({ action: 'translate', room: r.id, ids });
    if (d?.error) return toast(AIERR[d.error] || 'Traduction indisponible pour le moment.');
    if (d?.n && cur === r.id) await loadMsgs();
  } catch (e) {
    console.error(e);
  }
}
function placeUI() {
  const room = cur,
    to = el('input', {
      maxLength: 150,
      placeholder: 'Adresse, ville, restaurant…',
      ariaLabel: 'Lieu ou arrivée',
    }),
    fr = el('input', { maxLength: 150, placeholder: 'Position de chacun', ariaLabel: 'Départ' }),
    md = el(
      'select',
      { ariaLabel: 'Trajet' },
      ...Object.entries(MODE).map(([k, v]) => el('option', { value: k }, v)),
    );
  const send = (dir) => async (e) => {
    const t = to.value.trim(),
      f = fr.value.trim();
    if (!t) {
      to.focus();
      return toast('Indiquez un lieu.');
    }
    const p = new URLSearchParams(
      dir
        ? { api: 1, destination: t, ...(f ? { origin: f } : {}), travelmode: md.value }
        : { api: 1, query: t },
    );
    e.target.disabled = true;
    if (
      await post(room, {
        body:
          (dir ? md.selectedOptions[0].text.split(' ')[0] + ' Itinéraire vers ' + t : '📍 ' + t) +
          ' https://www.google.com/maps/' +
          (dir ? 'dir' : 'search') +
          '/?' +
          p,
      })
    )
      close();
    else e.target.disabled = false;
  };
  show(
    el('h2', {}, 'Lieu et itinéraire'),
    navigator.geolocation &&
      el(
        'button',
        {
          className: 'alt',
          onclick: () => {
            close();
            locUI();
          },
        },
        '📍 Envoyer ma position actuelle',
      ),
    el('label', {}, 'Lieu ou arrivée', to),
    el('button', { className: 'go', onclick: send(false) }, 'Envoyer le lieu'),
    el('div', { className: 'sec', style: 'margin:4px 0 0' }, 'Ou un itinéraire vers ce lieu'),
    el(
      'div',
      { className: 'flex' },
      el('label', { style: 'flex:3;min-width:0' }, 'Départ', fr),
      el('label', { style: 'flex:2;min-width:0' }, 'Trajet', md),
    ),
    el('button', { className: 'go', onclick: send(true) }, 'Envoyer l’itinéraire'),
  );
}
// Position : une seule fois, jamais suivie
function locUI() {
  const room = cur;
  toast('Recherche de votre position…');
  navigator.geolocation.getCurrentPosition(
    (g) => {
      const c = g.coords,
        u = `https://www.google.com/maps/search/?api=1&query=${c.latitude.toFixed(5)},${c.longitude.toFixed(5)}`;
      show(
        el('h2', {}, 'Envoyer ma position ?'),
        el(
          'p',
          { style: 'margin:0' },
          `Position actuelle, à ${Math.max(1, Math.round(c.accuracy))} m près. Elle est envoyée une seule fois et ne vous suit pas.`,
        ),
        el(
          'a',
          { className: 'alt', href: u, target: '_blank', rel: 'noopener noreferrer' },
          'Vérifier sur la carte',
        ),
        el(
          'button',
          {
            className: 'go',
            onclick: async (e) => {
              e.target.disabled = true;
              try {
                await post(room, { body: '📍 Ma position ' + u });
                close();
              } catch (x) {
                e.target.disabled = false;
                oops(x);
              }
            },
          },
          'Envoyer',
        ),
      );
    },
    (e) =>
      toast(
        e.code === 1
          ? 'Position refusée. Autorisez-la dans les réglages du téléphone.'
          : 'Position introuvable. Réessayez près d’une fenêtre.',
      ),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
  );
}
function pollUI() {
  const room = cur,
    q = el('input', { maxLength: 300, placeholder: 'Quand se voit-on ?', ariaLabel: 'Question' }),
    box = el('div', { style: 'display:grid;gap:8px' }),
    plus = el(
      'button',
      { className: 'tb', style: 'color:var(--brand)', onclick: () => add().focus() },
      'Ajouter un choix',
    );
  let many = false;
  const add = () => {
    const n = box.children.length + 1,
      i = el('input', {
        maxLength: 100,
        placeholder: 'Choix ' + n,
        ariaLabel: 'Choix ' + n,
        oninput: () => {
          if (i === box.lastElementChild && i.value && n < 10) add();
        },
      });
    box.append(i);
    plus.hidden = n >= 10;
    return i;
  };
  add();
  add();
  show(
    el('h2', {}, 'Nouveau sondage'),
    el('label', {}, 'Question', q),
    el('label', {}, 'Choix', box),
    plus,
    togg('Plusieurs réponses possibles', false, (v) => (many = v)),
    el(
      'button',
      {
        className: 'go',
        onclick: async (e) => {
          const o = [...box.children].map((i) => i.value.trim()).filter(Boolean);
          if (!q.value.trim()) return toast('Écrivez une question.');
          if (o.length < 2) return toast('Ajoutez au moins deux choix.');
          if (new Set(o).size < o.length) return toast('Deux choix sont identiques.');
          e.target.disabled = true;
          try {
            await api.poll(room, q.value.trim(), o, many);
            close();
            await loadMsgs(true);
            loadRooms();
          } catch (x) {
            e.target.disabled = false;
            oops(x);
          }
        },
      },
      'Envoyer le sondage',
    ),
    el('small', {}, 'Les votes sont visibles par tous les membres.'),
  );
  q.focus();
}
let shown = 0;
function drawMsgs(stick) {
  const r = rooms.find((x) => x.id === cur);
  if (!r) return;
  if (pvHid(cur) && pvState() === 'ok') {
    shown = 0;
    $('msgs').replaceChildren(pvShapes());
    return;
  }
  if (selM && selM.room_id === cur && selNow()) {
    selLate = true;
    return;
  }
  const top = shown;
  const b = $('msgs'),
    low = stick || (atEnd && shown > 0) || b.scrollHeight - b.scrollTop - b.clientHeight < 90,
    fromEnd = b.scrollHeight - b.scrollTop,
    J = waJ[cur],
    L = [],
    k = [];
  let day = '';
  for (const [i, m] of msgs.entries()) {
    const near = (x) =>
      x &&
      x.sender === m.sender &&
      Math.abs(new Date(x.created_at) - new Date(m.created_at)) < 3e5 &&
      new Date(x.created_at).toDateString() === new Date(m.created_at).toDateString();
    const first = !near(msgs[i - 1]),
      end = !near(msgs[i + 1]),
      emo = m.body && /^(\p{Extended_Pictographic}|\u200d|\ufe0f|\p{Emoji_Modifier}){1,12}$/u.test(m.body);
    const im = m.image_path && el('img', { alt: 'Photo' });
    if (im)
      api
        .img(m.image_path)
        .then((u) => {
          if (u) im.src = u;
        })
        .catch(() => {});
    if (im)
      im.onload = () => {
        if (low) b.scrollTop = b.scrollHeight;
      };
    const seen =
      m.sender === me &&
      Object.entries(r.reads).every(([u, t]) => u === me || new Date(t) >= new Date(m.created_at));
    const rx = {};
    (m.reactions || []).forEach((x) => (rx[x.emoji] = (rx[x.emoji] || 0) + 1));
    const has = Object.keys(rx).length > 0;
    L.push({
      t: +new Date(m.created_at),
      e: el(
        'div',
        {
          className:
            'm' +
            (m.sender === me ? ' me' : '') +
            (end ? ' end' : '') +
            (emo ? ' emo' : '') +
            (has ? ' hasrx' : '') +
            (top && m.id > top ? ' pop' : ''),
          tabIndex: 0,
          'data-id': m.id,
          ...press(m),
        },
        m.forwarded && el('div', { className: 'fw' }, '↪ Transféré'),
        m.quote &&
          el(
            'button',
            {
              className: 'q',
              onclick: (e) => {
                e.stopPropagation();
                jump(m.room_id, m.quote.id);
              },
            },
            el('b', {}, nm(m.quote.sender)),
            el('span', {}, sum(m.quote)),
          ),
        m.file_path && fileView(m),
        kind(m) === 'audio' && !m.pv && voiceText(m),
        r.is_group &&
          first &&
          m.sender !== me &&
          el(
            'div',
            {
              className: 'who',
              style: `color:light-dark(hsl(${hue(nm(m.sender))} 60% 32%),hsl(${hue(nm(m.sender))} 60% 75%))`,
            },
            nm(m.sender),
          ),
        im,
        m.wiki &&
          el(
            'button',
            {
              className: 'w',
              onclick: (e) => {
                e.stopPropagation();
                wikiOpen(m.wiki);
              },
            },
            wimg(m.wiki) && el('img', { src: wimg(m.wiki), alt: '' }),
            el(
              'div',
              {},
              el('b', {}, String(m.wiki.title)),
              el('span', {}, String(m.wiki.text || '')),
              el('i', {}, 'Wikipédia'),
            ),
          ),
        (() => {
          try {
            return m.expenses
              ? expView(m)
              : m.polls
                ? (m.polls.kind === 'list' ? listView : m.polls.kind === 'draw' ? drawView : pollView)(m)
                : trView(m, r);
          } catch (e) {
            console.error(e);
            return el('p', { className: 'sx' }, m.body || '');
          }
        })(),
        m.sender === ai &&
          !r.is_group &&
          /\binvit/i.test(m.body || '') &&
          el(
            'button',
            {
              className: 'go',
              style: 'width:100%;margin:10px 0 4px',
              onclick: (e) => {
                e.stopPropagation();
                invite();
              },
            },
            'Créer le lien d’invitation',
          ),
        (end || m.edited_at || m.star || m.keeps) &&
          el(
            'div',
            { className: 't' },
            (m.star ? '★ ' : '') +
              (m.keeps ? 'album · ' : '') +
              (m.edited_at ? 'modifié · ' : '') +
              hm(m.created_at),
            m.sender === me &&
              el(
                'span',
                { className: 'tk' + (seen ? ' ok' : ''), role: 'img', ariaLabel: seen ? 'Vu' : 'Envoyé' },
                seen ? '✓✓' : '✓',
              ),
          ),
        has &&
          el(
            'span',
            { className: 'rx' },
            Object.entries(rx)
              .map(([e, n]) => e + (n > 1 ? ' ' + n : ''))
              .join('  '),
          ),
      ),
    });
  }
  // Historique WhatsApp importé : fondu à sa date, sur cet appareil seulement
  const V = J ? waMele(L, J) : L,
    an = new Date().getFullYear();
  if (more || J?.reste)
    k.push(el('button', { className: 'alt', onclick: J ? waAvant : older }, 'Messages précédents'));
  else k.push(espCard(r));
  for (const q of V) {
    const D = new Date(q.t),
      d = D.toLocaleDateString(LOC, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: D.getFullYear() === an ? undefined : 'numeric',
      });
    if (d !== day) k.push(el('div', { className: 'day' }, (day = d)));
    k.push(q.e);
  }
  shown = Math.max(shown, ...msgs.map((m) => m.id));
  b.replaceChildren(...k.filter(Boolean));
  b.scrollTop = low ? b.scrollHeight : b.scrollHeight - fromEnd;
  if (J && !J.a.dbl && !J.tri) {
    J.tri = true;
    const id = cur;
    waTri(
      J.a,
      J.M,
      (i) => {
        for (let j = i; j < i + 6; j++) J.noeuds.delete(j);
        clearTimeout(J.att);
        J.att = setTimeout(() => cur === id && drawMsgs(), 400);
      },
      () => waJ[id] !== J,
    );
  }
}
// Appui long : menu. Double appui : cœur.
let held = false;
let ptx = false;
function press(m) {
  let t,
    x,
    y,
    last = 0,
    dx = 0,
    tap;
  const stop = () => clearTimeout(t),
    end = (e) => {
      stop();
      e.currentTarget.style.transform = '';
      if (dx > 55) {
        held = true;
        setTimeout(() => (held = false), 60);
        reply(m);
      }
      dx = 0;
    };
  return {
    onpointerdown: (e) => {
      held = false;
      dx = 0;
      x = e.clientX;
      y = e.clientY;
      stop();
      ptx = e.pointerType !== 'mouse' && !!e.target.closest?.('.sx');
      if (e.button === 0)
        t = setTimeout(
          () => {
            if (ptx && (selM || selNow())) return;
            held = true;
            navigator.vibrate?.(10);
            menu(m);
          },
          ptx ? 900 : 420,
        );
    },
    onpointermove: (e) => {
      const a = e.clientX - x,
        b = Math.abs(e.clientY - y);
      if (Math.hypot(a, b) > 10) stop();
      if (selM) return;
      if (e.pointerType === 'touch' && (dx || (a > 14 && b < 12))) {
        dx = Math.max(0, Math.min(a, 76));
        e.currentTarget.style.transform = `translateX(${dx}px)`;
      }
    },
    onpointerup: end,
    onpointercancel: (e) => {
      dx = 0;
      end(e);
    },
    onpointerleave: stop,
    oncontextmenu: (e) => {
      if (ptx || selNow()) return stop();
      e.preventDefault();
      stop();
      if (!held && !$('dlg').open) menu(m);
    },
    onclick: (e) => {
      if (e.target.closest('a,.w,button')) return;
      const n = Date.now();
      if (n - last < 320) {
        last = 0;
        clearTimeout(tap);
        const h = (m.reactions || []).some((r) => r.user_id === me && r.emoji === '❤️');
        api
          .react(m.id, h ? null : '❤️')
          .then(loadMsgs)
          .catch(oops);
      } else {
        last = n;
        if (e.target.matches('.m>img') && e.target.src) {
          const u = e.target.src;
          tap = setTimeout(() => media(u, 'image'), 330);
        }
      }
    },
    onkeydown: (e) => {
      if (e.key === 'Enter' && e.target === e.currentTarget) menu(m);
    },
  };
}
$('msgs').addEventListener(
  'click',
  (e) => {
    if (held) {
      held = false;
      e.preventDefault();
      e.stopPropagation();
    }
  },
  true,
);
$('msgs').addEventListener(
  'scroll',
  () => {
    const b = $('msgs');
    atEnd = b.scrollHeight - b.scrollTop - b.clientHeight < 90;
    $('down').hidden = !cur || b.scrollHeight - b.scrollTop - b.clientHeight < 400;
  },
  { passive: true },
);
$('down').onclick = () => $('msgs').scrollTo({ top: 1e9, behavior: 'smooth' });
