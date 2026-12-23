// Claude coupé à l'inscription, demande, activation
import { chromium, devices } from 'playwright'; import { readFileSync } from 'fs'; import { createServer } from 'http';
const D = '..', html = readFileSync(D + '/index.html', 'utf8').replace(/SUPABASE_URL = ".*?"/, 'SUPABASE_URL = ""').replace(/\n\{\n([\s\S]*)\n\}\s*<\/script>/, (_, x) => '\n' + x + '\n</script>');
const srv = createServer((q, r) => { const f = q.url.split(/[?#]/)[0].slice(1) || 'index.html'; try { r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/png'); r.end(f === 'index.html' ? html : readFileSync(D + '/' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(8941);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ok = (n, v) => { if (!v) { console.log('ERR', n); process.exitCode = 1; } };
for (const loc of ['fr-CH', 'de-CH']) {
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: loc }), p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERR', loc, e.message));
  await p.goto('http://localhost:8941/'); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.F = { on: false, can_ask: true, asked: false, reqs: [] }; api.myAi = async () => ({ ...F }); api.askAi = async () => { F.asked = true; }; admin = false; });
  await p.evaluate(() => aiState());
  const G = 'rooms.find((r) => r.is_group)';
  await p.evaluate(`open(${G}.id)`); await p.waitForTimeout(300);
  let r = await p.evaluate(`(() => { plus(); const t = document.querySelector('#cm').textContent; uncm(); settings(); const s = document.querySelector('#box').textContent; close(); menu(msgs[0]); const m = document.querySelector('#cm').textContent; uncm(); fraisUI(cur); return { t, s, m, ph: $('txt').placeholder, tool: !!api.tool }; })()`);
  await p.waitForTimeout(300); const fr = await p.evaluate(() => document.querySelector('#box').textContent);
  if (loc === 'fr-CH') {
    ok('panneau : demander', r.t.includes('Demander Claude') && !r.t.includes('Rédiger') && !r.t.includes('@Claude') && !r.t.includes('Résumé'));
    ok('réglages du groupe', !r.s.includes('Traduire les messages') && !r.s.includes('Résumer')); ok('menu', !r.m.includes('Claude') && r.m.includes('Répondre'));
    ok('champ', r.ph === 'Message'); ok('frais', !fr.includes('Scanner') && fr.includes('Saisir'));
  }
  await p.evaluate(() => { close(); askAiUI(); }); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/d1-${loc}.png` });
  await p.click('#box .go'); await p.waitForTimeout(400); ok('demande', await p.evaluate(() => F.asked && aiSt.asked));
  await p.evaluate(() => { cur = null; tab = 'me'; document.body.className = ''; $('back').click(); drawTab(); }); await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/d2-${loc}.png` });
  if (loc === 'fr-CH') ok('réglages', (await p.evaluate(() => document.body.innerText)).includes('Demander l’accès à Claude'));
  // côté administrateur
  await p.evaluate(() => { Object.assign(F, { on: true, reqs: [{ id: 'a', name: 'Camille' }] }); admin = true; window.V = []; api.aiUser = async (u, v) => { V.push([u, v]); F.reqs = []; }; tab = 'chat'; drawTab(); return aiState(); }); await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/d3-${loc}.png` });
  ok('retour', await p.evaluate(() => !!api.tool && !!document.querySelector('.tip')));
  const w = await p.evaluate(() => [...document.querySelectorAll('.tip')].map((x) => x.textContent).join('|')); ok('bandeau ' + w, w.includes('Camille') && w.includes(loc === 'fr-CH' ? 'demande l’accès à Claude' : 'möchte Zugang zu Claude'));
  await p.click('.tip .go'); await p.waitForTimeout(400); ok('activé', (await p.evaluate(() => JSON.stringify(V) + document.querySelectorAll('.tip').length)) === '[["a",true]]0');
  await c.close();
}
await b.close(); srv.close();
