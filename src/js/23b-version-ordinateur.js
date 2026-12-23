// ---------- Téléphone réglé sur « version pour ordinateur » ----------
// La page fait alors 980 points de large : après l'inscription, le téléphone reste zoomé sur une zone vide et tout semble noir.
if (
  navigator.maxTouchPoints > 0 &&
  innerWidth > 760 &&
  innerHeight > innerWidth &&
  /X11; Linux/.test(navigator.userAgent) &&
  !flag('ordi')
) {
  const d = el(
    'div',
    { id: 'ordi', role: 'alertdialog' },
    el('b', {}, 'Votre navigateur affiche la version pour ordinateur'),
    el(
      'p',
      {},
      'Sur un téléphone, l’app paraît alors minuscule ou toute noire. Ouvrez le menu du navigateur, en bas ou en haut à droite, et désactivez « Version pour ordinateur ».',
    ),
    el(
      'button',
      {
        onclick: () => {
          mark('ordi');
          d.remove();
        },
      },
      'Continuer quand même',
    ),
  );
  document.body.append(d);
  addEventListener('resize', () => innerWidth <= 760 && d.remove());
}
