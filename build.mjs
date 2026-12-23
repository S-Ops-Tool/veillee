// Assemble src/ en une seule page, index.html, et prépare les traductions. À lancer après chaque changement : node build.mjs
import { readFileSync as lire, writeFileSync as ecrire, readdirSync } from 'node:fs';
const ici = new URL('./', import.meta.url),
  f = (p) => new URL(p, ici);
const js = readdirSync(f('src/js'))
  .filter((x) => x.endsWith('.js'))
  .sort();
const morceaux = {
  STYLE: lire(f('src/style.css'), 'utf8').trimEnd(),
  SCRIPT: js.map((x) => lire(f('src/js/' + x), 'utf8').trimEnd()).join('\n'),
};
const version = lire(f('version.txt'), 'utf8').trim();
let page = lire(f('src/page.html'), 'utf8');
if (!page.includes(`APPV = "${version}"`))
  throw new Error('APPV (src/page.html) et version.txt sont différents');
page = page.replace(/@@(STYLE|SCRIPT)@@/g, (_, k) => morceaux[k]);
// Traductions : une ligne par texte, français|anglais|allemand|italien|espagnol|portugais ; {1} et {2} sont les parties variables
const lignes = lire(f('langues/textes.txt'), 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((l) => l.split('|'));
const chiffres =
  /^(✦ .*)?\{1\} (sur \{2\}|contacts?|membres|votants?.*|réponses? · .*)$|souvenirs?$|^✦|^Couleur|^Choix/;
const sorties = { 'index.html': page };
['en', 'de', 'it', 'es', 'pt'].forEach((langue, n) => {
  const e = {},
    p = [],
    trous = (t) => [...new Set(t.match(/\{\d\}/g) || [])].sort().join();
  for (const l of lignes) {
    if (l.length !== 6) throw new Error('Il faut 6 colonnes : ' + l[0]);
    const [fr, t] = [l[0], l[n + 1]];
    if (trous(fr) !== trous(t)) throw new Error(`Parties variables différentes (${langue}) : ${fr}`);
    if (fr.includes('{1}')) p.push(chiffres.test(fr) && !fr.startsWith('{1} · {2}') ? [fr, t, 1] : [fr, t]);
    else if (fr !== t) e[fr] = t;
  }
  const poids = (x) => x[0].replace(/\{\d\}/g, '').length;
  sorties[`langues/${langue}.json`] = JSON.stringify({ e, p: p.sort((a, b) => poids(b) - poids(a)) });
});
for (const [nom, texte] of Object.entries(sorties)) {
  if (process.argv[2] !== '--verifier') ecrire(f(nom), texte);
  else if (lire(f(nom), 'utf8') !== texte) {
    console.error(nom + " n'est pas à jour : lancer node build.mjs");
    process.exit(1);
  }
}
