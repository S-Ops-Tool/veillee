# Communication : installation

## 1. Supabase (comptes, messages, photos)
1. Créez un projet sur https://supabase.com (région Zurich ou Francfort).
2. Authentication > Sign In / Providers > Email : désactivez « Confirm email ».
3. SQL Editor : collez tout `schema.sql`, puis Run (une seule fois). Le résultat affiche le code d'invitation.
4. Project Settings > API : copiez l'URL du projet et la clé « publishable » (ou « anon »).

## 2. Configuration
En haut de `index.html`, collez ces deux valeurs dans `SUPABASE_URL` et `SUPABASE_KEY`.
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
- Pas d'appels de groupe ni de chiffrement de bout en bout.
- Appels à deux sans serveur relais : certains réseaux mobiles ou d'entreprise peuvent les bloquer.
- L'administrateur du projet Supabase peut techniquement lire les messages.
- Mot de passe oublié : l'administrateur crée un lien et l'envoie lui-même (pas d'e-mail automatique).
- Chacun a ses propres contacts ; les membres d'un groupe commun se voient entre eux. Toute personne inscrite peut inviter quelqu'un.
- Fichiers : 20 Mo maximum. Les fichiers des messages supprimés sont effacés dans les dix minutes.

`schema.sql` contient la première version de la base. Les évolutions (notifications, invitations, groupes, fichiers, assistant)
sont dans Supabase > Database > Migrations, et les fonctions `assistant` et `push` dans Edge Functions.

À chaque publication, augmenter `APPV` dans `index.html` et le numéro de `version.txt` : l'app propose alors « Actualiser ».
