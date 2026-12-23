#!/bin/bash
# À lancer avant chaque publication : assemblage, syntaxe, doublons, noms oubliés, tous les tests. N'affiche que « fini » si tout va bien.
# Une fois : cd tests && npm install
cd "$(dirname "$0")/.."; node build.mjs --verifier || exit 1
S=$(mktemp -d)/x.js; sed -n '/^<script>$/,$p' index.html | awk '/^\{$/{p=1} p' | sed '/^<\/script>/,$d' > $S; node --check $S || exit 1
grep -oE "^(async )?function [A-Za-z0-9_]+" $S | sed 's/async //' | sort | uniq -d
(cd /tmp && npx --yes eslint@8 --no-eslintrc --env browser,es2022 --parser-options=ecmaVersion:2022 --rule '{"no-undef":2}' $S | grep error | grep -vE "VAPID|APPV|CloseWatcher|TOOLS|SUPABASE|supabase|✖")
cd tests; for f in ui*.mjs; do timeout 110 node $f > /tmp/o 2>&1; c=$?; [ $c = 0 ] || echo "ECHEC $f ($c)"; grep -E "^ERR|^CONSOLE" /tmp/o | grep -v "localStorage' property" | cut -c1-150; done; rm -f ../_d.html; echo fini
