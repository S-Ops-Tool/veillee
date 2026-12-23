// ---------- Réponse, modification, transfert ----------
function setCtx(c) {
  if (ctx?.ed && !c) {
    $('txt').value = '';
    size();
  }
  ctx = c;
  $('ctx').hidden = !c;
  if (c)
    $('ctx').replaceChildren(
      el(
        'div',
        {},
        el('b', {}, c.ed ? 'Modifier le message' : 'Répondre à ' + nm(c.m.sender)),
        el('span', {}, sum(c.m)),
      ),
      el(
        'button',
        { className: 'ic', ariaLabel: 'Annuler', onclick: () => setCtx(null) },
        ico('M6 6l12 12M18 6L6 18', 20),
      ),
    );
}
const reply = (m) => {
  setCtx(null);
  setCtx({ m });
  $('txt').focus();
};
function forward(m) {
  show(
    el('h2', {}, 'Transférer à'),
    ...rooms.map((r) =>
      el(
        'button',
        {
          className: 'ln',
          onclick: async () => {
            close();
            toast('Envoi…');
            try {
              const n = { forwarded: true };
              if (m.body) n.body = m.body;
              if (m.wiki) n.wiki = m.wiki;
              if (m.image_path)
                n.image_path = await api.upload(
                  r.id,
                  await (await fetch(await api.img(m.image_path))).blob(),
                );
              if (m.file_path) {
                const b = await (await fetch(await api.file(m.file_path))).blob();
                n.file_path = await api.put(r.id, b, m.file_path.split('.').pop());
                n.file_name = m.file_name;
                n.file_type = m.file_type;
                if (m.wave) n.wave = m.wave;
              }
              if (await post(r.id, n, true)) toast('Transféré à ' + rn(r));
            } catch (e) {
              oops(e);
            }
          },
        },
        av(rn(r), r.is_group, !r.is_group && other(r)),
        rn(r),
      ),
    ),
  );
}
