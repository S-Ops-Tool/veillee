// Messages privés masqués : rien dans la page avant la reconnaissance, ni après le départ
import { chromium, devices } from 'playwright'; import { readFileSync } from 'fs'; import { createServer } from 'http';
const D = '..', html = readFileSync(D + '/index.html', 'utf8').replace(/SUPABASE_URL = ".*?"/, 'SUPABASE_URL = ""').replace(/\n\{\n([\s\S]*)\n\}\s*<\/script>/, (_, x) => '\n' + x + '\n</script>');
const web = createServer((q, r) => { const f = q.url.split(/[?#]/)[0].slice(1) || 'index.html'; try { r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/png'); r.end(f === 'index.html' ? html : readFileSync(D + '/' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(8956);
const ok = (n, v) => { if (!v) { console.log('ERR', n); process.exitCode = 1; } };
const N = { a: 'Vianney', b: 'Anna' }, now = () => new Date().toISOString();
let id = 0; const K = [], M = [], F = {}, R = [{ id: 'n', is_group: false, created_at: now(), reads: { a: now(), b: now() } }];
const S = {
  people: () => N, rooms: () => R.map((r) => ({ ...r, last: M.filter((m) => m.room_id === r.id).at(-1), unread: 0 })), msgs: (u, r) => M.filter((m) => m.room_id === r).map((m) => ({ ...m, quote: M.find((x) => x.id === m.reply_to) })),
  send: (u, r, m) => { M.push({ id: ++id, room_id: r, sender: u, created_at: now(), ...m }); }, edit: (u, i, t) => { Object.assign(M.find((m) => m.id === i), { body: t, edited_at: now() }); },
  myKey: (u) => K.filter((k) => k.u === u).at(-1) || null, setKey: (u, kid, pub, box) => { const k = K.find((x) => x.u === u && x.kid === kid); if (k) k.box = box; else { K.push({ u, kid, pub, box }); if (R[1]) S.send(u, 'p', { body: 'e0:ready' }); } }, roomKeys: () => K.map(({ u, kid, pub }) => ({ u, kid, pub })),
  mkPriv: (u) => { if (!R[1]) { R.push({ id: 'p', is_group: false, private: true, created_at: now(), reads: { a: now(), b: now() } }); S.send(u, 'p', { body: 'e0:new' }); } return 'p'; },
  putRaw: (u, r, b) => { const p = r + '/' + ++id; F[p] = b; return p; }, file: (u, p) => 'data:application/octet-stream;base64,' + F[p],
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const phone = async (u, c) => {
  c ??= await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: 'fr-CH' });
  await c.addInitScript(() => { try { ; } catch {} }); const p = await c.newPage(); const cdp = await c.newCDPSession(p); await cdp.send('WebAuthn.enable'); const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } }); p.visage = (v) => cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: v }); p.oublie = () => cdp.send('WebAuthn.clearCredentials', { authenticatorId }); p.on('pageerror', (e) => console.log('ERR', u, e.message));
  await p.exposeFunction('srv', async (f, ...a) => S[f](u, ...a) ?? null); await p.goto('http://localhost:8956/'); await p.waitForTimeout(500);
  await p.evaluate(async ([u, N, L]) => { me = u; people = N; bots = new Set(); ai = null; rooms = []; lastIn = null; const s = {}; for (const f of L) s[f] = (...a) => srv(f, ...a);
    s.put = async (r, b) => { const x = new Uint8Array(await b.arrayBuffer()); return srv('putRaw', r, btoa(String.fromCharCode(...x))); }; s.upload = s.put; s.img = s.file; for (const k of ['keep', 'album', 'poll', 'event', 'roomLang', 'outils', 'tool', 'addExp', 'mkList']) s[k] = async () => { window.LEAK = k; };
    Object.assign(s, { join() {}, typing() {}, listen() {}, read: async () => {}, blocks: async () => [], statuses: async () => [], online: async () => false, ttl: async () => {}, stars: async () => [] });
    PV.srv = undefined; PV.mine = {}; PV.keys = {}; PV.ok = {}; pvReady = null; api = prive(s); await loadRooms(); }, [u, N, ['people', 'rooms', 'msgs', 'send', 'edit', 'myKey', 'setKey', 'roomKeys', 'mkPriv', 'file']]);
  return p;
};
const A = await phone('a'), B = await phone('b');
const enroll = async (p, n) => { await p.waitForFunction(() => $('box').innerText.includes('Continuer')); const code = (await p.textContent('#box .code')).replace(/\u2060/g, '').replace(/^(.{14})/, '$1-'); ok('clé enregistrée ' + n, K.some((k) => k.u === n)); await p.waitForTimeout(400); await p.screenshot({ path: `/tmp/pv-code-${n}.png` }); await p.click('#box >> text=Continuer'); await p.waitForFunction(() => !$('dlg').open); await p.waitForTimeout(300); return code; };
// Vianney crée
await A.evaluate(() => pvNew()); await A.waitForTimeout(200); await A.screenshot({ path: '/tmp/pv-new.png' }); await A.click('#box .ln'); const cA = await enroll(A, 'a'); ok('format code', /^([0-9A-HJKMNP-TV-Z]{4}-){5}[0-9A-HJKMNP-TV-Z]{4}$/.test(cA));
await A.waitForTimeout(500);
// Anna active
await B.evaluate(async () => { await loadRooms(); await open('p'); }); await B.waitForTimeout(400); await B.screenshot({ path: '/tmp/pv-anna.png' }); await B.click('#pvb .go'); const cB = await enroll(B, 'b'); 
await A.evaluate(() => refresh()); await A.waitForTimeout(400);
// première reconnaissance : explication, puis clé d'accès
const page = (p) => p.evaluate(() => document.documentElement.outerHTML.split('<script>')[0] + document.querySelector('#msgs').innerText + $('txt').value + JSON.stringify([msgs, vus, [...PV.seen]]));
ok('masquée', (await A.textContent('#pvb')).includes('masqués') && !(await A.isVisible('#comp')) && (await A.locator('.pvs i').count()) === 7); await A.screenshot({ path: '/tmp/rg-masque.png' });
await A.click('#pvb .go'); await A.waitForTimeout(250); await A.screenshot({ path: '/tmp/rg-premiere.png' }); ok('explication', (await A.textContent('#box')).includes('clé d’accès'));
await A.visage(false); await A.click('#box .go'); await A.waitForTimeout(500); ok('non reconnu', await A.evaluate(() => pvHid('p') && $('dlg').open && !localStorage['pvf:a'])); await A.visage(true); await A.click('#box .go'); await A.waitForFunction(() => !pvHid('p')); await A.waitForTimeout(300); ok('champ', await A.isVisible('#comp'));
await A.fill('#txt', 'Code du coffre 4827'); await A.evaluate(() => $('comp').requestSubmit()); await A.waitForTimeout(500); ok('lisible', (await page(A)).includes('4827')); await A.screenshot({ path: '/tmp/rg-lisible.png' });
// chez Anna : liste, bandeau, puis lecture
await B.evaluate(() => $('back').click()); await B.waitForTimeout(400); await B.evaluate(() => loadRooms()); await B.waitForTimeout(300); ok('aperçu masqué', (await B.textContent('#rooms')).includes('🔒 Message privé') && !(await page(B)).includes('4827')); await B.screenshot({ path: '/tmp/rg-liste.png' });
await B.evaluate(() => { window.LU = 0; const o = api.read; api.read = async (r) => { LU++; return o(r); }; }); S.rooms = ((o) => (u) => o(u).map((r) => ({ ...r, unread: u === 'b' && r.id === 'p' ? 1 : 0 })))(S.rooms); await B.evaluate(async () => { await loadRooms(); await open('p'); }); await B.waitForTimeout(400); ok('pas marquée lue', (await B.evaluate(() => LU)) === 0 && !(await page(B)).includes('4827'));
await B.click('#pvb .go'); await B.waitForTimeout(200); await B.click('#box .go'); await B.waitForFunction(() => !pvHid('p')); await B.waitForTimeout(500); ok('Anna lit', (await page(B)).includes('4827') && (await B.evaluate(() => LU)) > 0);
// brouillon en cours, puis l'app passe à l'arrière-plan : tout disparaît, et revient sans redemander pendant dix minutes
const fond = (p, v) => p.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
const oublier = (p) => p.evaluate(() => { PVM.until = 0; PVM.fails = 0; });
await A.fill('#txt', 'Brouillon secret'); await A.visage(false); await fond(A, true); let h = await page(A); ok('rien ne reste', !h.includes('4827') && !h.includes('Brouillon secret') && (await A.locator('.pvs').count()) === 1); await fond(A, false); await A.waitForTimeout(500); ok('revient sans redemander', (await page(A)).includes('4827') && (await A.inputValue('#txt')) === 'Brouillon secret'); await A.fill('#txt', '');
await A.evaluate(() => $('back').click()); await A.waitForTimeout(200); ok('quitter masque', !(await page(A)).includes('4827')); await A.locator('#rooms .row', { hasText: '🔒' }).first().click(); await A.waitForTimeout(500); ok('rouvre sans redemander', (await page(A)).includes('4827'));
// après dix minutes : masquée au retour ; échecs silencieux à l'ouverture, puis comptés au toucher
await fond(A, true); await oublier(A); await fond(A, false); await A.waitForTimeout(400); ok('masquée au retour', await A.evaluate(() => pvHid('p')));
await A.evaluate(() => $('back').click()); for (let i = 0; i < 4; i++) { await A.locator('#rooms .row', { hasText: '🔒' }).first().click(); await A.waitForTimeout(450); ok('échec silencieux', await A.evaluate(() => pvHid('p') && !$('dlg').open && !$('toast') && PVM.fails === 0)); await A.evaluate(() => $('back').click()); await A.waitForTimeout(100); }
await A.evaluate(() => open('p')); await A.waitForTimeout(500); for (let i = 0; i < 3; i++) { await A.click('#pvb .go'); await A.waitForTimeout(450); } ok('refusé', !(await page(A)).includes('4827') && !(await A.evaluate(() => $('dlg').open)) && (await A.locator('#toast button').count()) === 1);
await A.visage(true); await A.click('#toast button'); await A.waitForTimeout(250); ok('explication', (await A.textContent('#box')).includes('clé d’accès')); await A.click('#box .go'); await A.waitForFunction(() => !pvHid('p')); await A.waitForTimeout(300); ok('de nouveau ouverte', (await page(A)).includes('4827'));
// un seul geste depuis la liste, dès la reconnaissance expirée
await A.evaluate(() => $('back').click()); await oublier(A); await A.waitForTimeout(200); await A.locator('#rooms .row', { hasText: '🔒' }).first().click(); await A.waitForFunction(() => !pvHid('p')); await A.waitForTimeout(300); ok('un seul geste', (await page(A)).includes('4827'));
// inactivité
await A.clock.install(); await A.evaluate(() => pvTouch()); await A.clock.runFor(170000); ok('encore là', (await page(A)).includes('4827')); await A.evaluate(() => pvTouch()); await A.clock.runFor(170000); ok('le toucher prolonge', (await page(A)).includes('4827')); await A.clock.runFor(12000); ok('trois minutes', !(await page(A)).includes('4827')); await A.clock.resume();
// code de secours et réglage protégés
await A.visage(false); await A.evaluate(() => { PVM.until = Date.now() + 6e5; PVM.fails = 0; void pvMyCode(); }); await A.waitForTimeout(500); ok('code protégé', !(await A.evaluate(() => $('dlg').open))); await A.visage(true); await A.evaluate(() => { PVM.fails = 0; localStorage.pvm = '0'; pvSettings(); }); await A.waitForTimeout(500); await A.screenshot({ path: '/tmp/rg-reglage.png' }); ok('aucun réglage pour couper', (await A.locator('#box .tg').count()) === 0 && (await A.evaluate(() => pvMaskOn()))); await A.evaluate(() => { close(); pvHide(); });
// appareil sans verrouillage : la conversation reste fermée
await A.evaluate(() => { PVM.until = 0; PVM.bio = false; void pvReveal(); }); await A.waitForTimeout(400); ok('appareil sans code', (await A.evaluate(() => pvHid('p'))) && (await A.textContent('#box')).includes('ne peut pas vous reconnaître') && !(await page(A)).includes('4827'));
console.log('ui36 complet'); process.exit();
