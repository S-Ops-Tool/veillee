// Deux espaces : étiquette, carte, cadenas, message montré une seule fois
import { chromium, devices } from 'playwright'; import { readFileSync } from 'fs'; import { createServer } from 'http';
const D = '..', html = readFileSync(D + '/index.html', 'utf8').replace(/SUPABASE_URL = ".*?"/, 'SUPABASE_URL = ""').replace(/\n\{\n([\s\S]*)\n\}\s*<\/script>/, (_, x) => '\n' + x + '\n</script>');
const srv = createServer((q, r) => { const f = q.url.split(/[?#]/)[0].slice(1) || 'index.html'; try { r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/png'); r.end(f === 'index.html' ? html : readFileSync(D + '/' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(8955);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ok = (n, v) => { if (!v) { console.log('ERR', n); process.exitCode = 1; } };
for (const [loc, w] of [['fr-CH', 390], ['en-GB', 360], ['de-CH', 360]]) {
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: loc, viewport: { width: w, height: 664 } }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', loc, e.message));
  await p.goto('http://localhost:8955/'); await p.waitForTimeout(1200); await p.evaluate(() => { if ($('dlg').open) close(); localStorage.tip = 1; });
  // Message d'information : une fois, et jamais par-dessus une autre fenêtre
  await p.evaluate(() => { show(el('p', {}, 'occupé')); twoOnce(); }); ok('attend', (await p.textContent('#box')) === 'occupé'); await p.evaluate(() => { close(); twoOnce(); }); await p.waitForTimeout(350); await p.screenshot({ path: `/tmp/esp-info-${loc}.png` }); const t = await p.textContent('#box');
  ok('information', loc === 'fr-CH' ? t.includes('Deux espaces') && t.includes('Aucune IA ne les lit') : !/Vos |chiffrée|cadenas|groupes|compris/.test(t)); await p.click('#box .go'); await p.evaluate(() => twoOnce()); await p.waitForTimeout(100); ok('une seule fois', !(await p.evaluate(() => $('dlg').open)));
  // À deux
  await p.evaluate(() => { mcp.open = true; return open(rooms.find((r) => isDuo(r)).id); }); await p.waitForTimeout(500); ok('cadenas', await p.isVisible('#cp')); ok('étiquette', (await p.textContent('#title')).includes('✦')); await p.evaluate(() => { $('msgs').scrollTop = 0; }); ok('plus de carte une fois comprise', (await p.locator('.espc').count()) === 0); await p.evaluate(() => { delete localStorage.deux; drawMsgs(); $('msgs').scrollTop = 0; }); ok('carte avant', await p.isVisible('.espc')); await p.screenshot({ path: `/tmp/esp-duo-${loc}.png` });
  await p.evaluate(() => { $('calls').hidden = false; }); await p.screenshot({ path: `/tmp/esp-appels-${loc}.png` });
  ok('rien ne déborde', await p.evaluate(() => document.querySelector('#chat > header').scrollWidth <= innerWidth && $('title').getBoundingClientRect().width > 90));
  await p.click('#cp'); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/esp-cadenas-${loc}.png` }); const q = await p.evaluate(() => { window.N = 0; const o = api.mkPriv; api.mkPriv = async (u) => { N++; return o(u); }; return $('box').textContent; }); ok('demande avant de créer', loc !== 'fr-CH' || q.includes('Passer en privé avec')); ok('rien créé', (await p.evaluate(() => N)) === 0 && !(await p.evaluate(() => rooms.some((r) => r.private)))); await p.evaluate(() => close());
  // Déjà une conversation privée : on y va directement
  const direct = await p.evaluate(async () => { const r = rooms.find((x) => isDuo(x)), was = open; const f = { ...r, id: 'pp', private: true }; rooms.push(f); const z = pvOf(r)?.id; rooms.pop(); return z; }); ok('retrouve la privée', direct === 'pp');
  // Groupe : carte sans cadenas
  await p.evaluate(() => open(rooms.find((r) => r.is_group).id)); await p.waitForTimeout(400); ok('groupe', !(await p.isVisible('#cp')) && (await p.locator('.espc').count()) === 1 && (await p.locator('.espc i').count()) === 0);
}
process.exit();
