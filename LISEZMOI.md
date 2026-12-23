# Communication : installation

## 1. Supabase (comptes, messages, photos)
1. Créez un projet sur https://supabase.com (région Zurich ou Francfort).
2. Authentication > Sign In / Providers > Email : désactivez « Confirm email ».
3. SQL Editor : collez tout `schema.sql`, puis Run (une seule fois). Le résultat affiche le code d'invitation.
4. Project Settings > API : copiez l'URL du projet et la clé « publishable » (ou « anon »).

## 2. Configuration
En haut de `src/page.html`, collez ces deux valeurs dans `SUPABASE_URL` et `SUPABASE_KEY`, puis lancez `node build.mjs`.
La clé publishable peut être publique : les données sont protégées par les règles de `schema.sql`.
Ne mettez jamais la clé « secret » ou « service_role » dans ce fichier.

## 3. Mise en ligne (dans le dossier veillee, avec GitHub CLI connecté)
```
git init -b main
git add .
git commit -m "Communication"
gh repo create veillee --public --source=. --push
gh api -X POST "repos/{owner}/{repo}/pages" -f "source[branch]=main" -f "source[path]=/"
gh api "repos/{owner}/{repo}/pages" --jq .html_url
```
La dernière commande affiche l'adresse à partager (active après une ou deux minutes).

## 4. Vos proches
Envoyez-leur l'adresse et le code d'invitation, puis :
- iPhone : Safari > Partager > Sur l'écran d'accueil
- Android : Chrome > menu ⋮ > Ajouter à l'écran d'accueil

## Changer le code d'invitation (SQL Editor)
```
update private.invite set code = 'nouveaucode' returning code;
```
En minuscules. Les comptes existants ne sont pas touchés.

## Limites de cette version
- Appels de groupe limités à quatre personnes. Pas de chiffrement de bout en bout.
- Appels à deux sans serveur relais : certains réseaux mobiles ou d'entreprise peuvent les bloquer.
- L'administrateur du projet Supabase peut techniquement lire les messages.
- Mot de passe oublié : l'administrateur crée un lien et l'envoie lui-même (pas d'e-mail automatique).
- Chacun a ses propres contacts ; les membres d'un groupe commun se voient entre eux. Toute personne inscrite peut inviter quelqu'un.
- Fichiers : 20 Mo maximum. Les fichiers des messages supprimés sont effacés dans les dix minutes.

`schema.sql` contient la première version de la base. Les évolutions (notifications, invitations, groupes, fichiers, assistant)
sont dans Supabase > Database > Migrations, et les fonctions `assistant` et `push` dans Edge Functions.

## Modifier l'app
`index.html` et `langues/*.json` sont fabriqués : ne les modifiez jamais à la main.

- `src/page.html` : réglages (clés publiques, numéro de version) et structure de la page
- `src/style.css` : apparence
- `src/js/` : un fichier par thème, assemblés dans l'ordre de leur numéro. Ils forment un seul programme : une fonction d'un fichier est utilisable dans tous les autres.
- `langues/textes.txt` : tous les textes, une ligne par phrase, six langues séparées par `|`
- `aide.txt` : le mode d'emploi que lit Claude dans l'app
- `tests/` : un navigateur parcourt l'app en mode démo

```
node build.mjs
cd tests && npm install && bash tout.sh
```
Le deuxième bloc n'affiche que « fini » si tout va bien.

À chaque publication, augmenter `APPV` dans `src/page.html` et le numéro de `version.txt` : l'app se met alors à jour chez chacun.
