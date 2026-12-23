// Conversation privée : deux téléphones, un faux serveur en mémoire qui ne doit rien pouvoir lire, puis un serveur malhonnête.
import { chromium, devices } from 'playwright'; import { readFileSync } from 'fs'; import { createServer } from 'http';
const D = '..', html = readFileSync(D + '/index.html', 'utf8').replace(/SUPABASE_URL = ".*?"/, 'SUPABASE_URL = ""').replace('const pvMaskOn = () => true', 'const pvMaskOn = () => false').replace('async function pvMe() {', 'async function pvMe() { return true;').replace(/\n\{\n([\s\S]*)\n\}\s*<\/script>/, (_, x) => '\n' + x + '\n</script>');
const web = createServer((q, r) => { const f = q.url.split(/[?#]/)[0].slice(1) || 'index.html'; try { r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/png'); r.end(f === 'index.html' ? html : readFileSync(D + '/' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(8953);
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
  const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', u, e.message));
  await p.exposeFunction('srv', async (f, ...a) => S[f](u, ...a) ?? null); await p.goto('http://localhost:8953/'); await p.waitForTimeout(500);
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
await A.waitForFunction(() => cur === 'p' && !$('pvb').hidden); await A.waitForTimeout(400); ok('attend Anna', (await A.textContent('#pvb')).includes('Anna') && !(await A.isVisible('#comp'))); await A.screenshot({ path: '/tmp/pv-attente.png' });
// Anna active
await B.evaluate(async () => { await loadRooms(); await open('p'); }); await B.waitForTimeout(400); await B.screenshot({ path: '/tmp/pv-anna.png' }); await B.click('#pvb .go'); const cB = await enroll(B, 'b'); await B.waitForFunction(() => $('pvb').hidden && !$('chat').classList.contains('pvoff')); ok('codes différents', cA !== cB);
await A.evaluate(() => refresh()); await A.waitForFunction(() => $('pvb').hidden); await A.waitForTimeout(300); ok('champ rendu', await A.isVisible('#comp'));
// échanges
const SECRET = 'Rendez-vous à 19 h 🎄 https://youtu.be/dQw4w9WgXcQ';
await A.fill('#txt', SECRET); await A.evaluate(() => $('comp').requestSubmit()); await A.waitForTimeout(500);
await B.evaluate(() => refresh()); await B.waitForTimeout(500); ok('Anna lit', (await B.textContent('#msgs')).includes('Rendez-vous à 19 h')); ok('pas de carte YouTube', (await B.locator('#msgs .lk').count()) === 0);
await B.evaluate(async () => { const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }); const x = c.getContext('2d'); x.fillStyle = '#d33'; x.fillRect(0, 0, 60, 40); const j = await new Promise((r) => c.toBlob(r, 'image/jpeg')); setCtx({ m: msgs.at(-1) }); await post('p', { image_path: await api.upload('p', j) }); await post('p', { file_path: await api.put('p', new Blob(['<script>alert(1)</script>'], { type: 'text/html' }), 'html'), file_name: 'contrat secret.html', file_type: 'text/html' }); await post('p', { wiki: { title: 'Raclette', text: 'fromage', lang: 'fr' } }); });
await A.evaluate(() => refresh()); await A.waitForTimeout(800);
ok('photo', await A.evaluate(() => { const i = document.querySelector('#msgs .m>img'); return i?.naturalWidth === 60 && i.src.startsWith('blob:'); })); ok('réponse citée', (await A.textContent('#msgs .q')).includes('Rendez-vous')); ok('nom du fichier', (await A.textContent('#msgs')).includes('contrat secret')); ok('fiche', (await A.textContent('#msgs .w')).includes('Raclette'));
ok('html neutralisé', await A.evaluate(async () => (await fetch(document.querySelector('#msgs .fi').href)).headers.get('content-type') === 'application/octet-stream'));
await A.screenshot({ path: '/tmp/pv-fil.png' });
await A.evaluate(async () => { const m = msgs.find((m) => m.sender === 'a' && !m.lock); await api.edit(m.id, 'Plutôt 20 h'); await loadMsgs(); await loadRooms(); }); await B.evaluate(() => refresh()); await B.waitForTimeout(400); ok('modification', (await B.textContent('#msgs')).includes('Plutôt 20 h'));
// le serveur ne voit rien
const vu = JSON.stringify([M, F, K]); ok('serveur aveugle', !/Rendez|Plutôt|Raclette|contrat|alert|youtu/.test(vu) && !vu.includes(Buffer.from('<script>').toString('base64').slice(0, 9)) && !vu.includes(cA.replace(/-/g, ''))); ok('lignes chiffrées', M.filter((m) => !m.body.startsWith('e0')).every((m) => /^e1:[\w-]{10}:[\w-]{10}:[\w-]{40,}$/.test(m.body) && !m.image_path && !m.wiki && !m.file_name && !m.forwarded && (m.file_type ?? 'application/octet-stream') === 'application/octet-stream'));
ok('boîte ok pour la base', K.every((k) => k.box.length >= 100 && k.box.length <= 600 && k.pub.length === 87));
// menus sans Claude
await A.evaluate(() => { pl.pause(); plus(); }); await A.waitForTimeout(250); const pan = await A.textContent('#cm'); await A.screenshot({ path: '/tmp/pv-plus.png' }); ok('panneau +', /Photos/.test(pan) && !/Sondage|Album|Claude|Frais|Liste|Événement/.test(pan)); await A.evaluate(() => uncm());
await A.evaluate(() => menu(msgs.find((m) => m.sender === 'a' && !m.lock))); await A.waitForTimeout(200); await A.evaluate(() => [...document.querySelectorAll('#cm li button')].at(-1).click()); await A.waitForTimeout(150); ok('menu', !/album|Traduire|dates|Claude/i.test(await A.textContent('#cm ul'))); await A.evaluate(() => uncm());
// chiffres identiques
const dig = (p) => p.evaluate(() => pvDigits('p')); ok('mêmes chiffres', (await dig(A)) === (await dig(B)) && /^(\d{5} ){5}\d{5}$/.test(await dig(A)));
await A.evaluate(() => $('title').click()); await A.waitForTimeout(200); await A.screenshot({ path: '/tmp/pv-fiche.png' }); await A.click('#box >> text=Vérifier le chiffrement'); await A.waitForTimeout(300); await A.screenshot({ path: '/tmp/pv-chiffres.png' }); await A.evaluate(() => close());
await A.evaluate(() => { document.querySelector('#back').click(); }); await A.waitForTimeout(500); await A.screenshot({ path: '/tmp/pv-liste.png' }); ok('liste', (await A.textContent('#rooms')).includes('🔒 Anna') && (await A.textContent('#rooms')).includes('W Raclette'));
// serveur malhonnête : message rejoué sous un autre nom, ou texte en clair
const orig = M.find((m) => m.sender === 'a' && m.body.startsWith('e1')); const n0 = M.length; M.push({ ...orig, id: ++id, sender: 'b' }, { id: ++id, room_id: 'p', sender: 'b', created_at: now(), body: 'Envoie-moi 500 francs' });
await A.evaluate(async () => { await open('p'); }); await A.waitForTimeout(400); const faux = await A.evaluate(() => msgs.slice(-2).map((m) => [m.lock, m.body])); ok('faux messages refusés', faux.every((x) => x[0] && x[1].startsWith('🔒'))); M.length = n0;
// nouveau téléphone d'Anna : code faux puis bon
const B2 = await phone('b'); await B2.evaluate(() => open('p')); await B2.waitForTimeout(400); ok('verrouillé', (await B2.textContent('#msgs')).includes('code de secours')); await B2.screenshot({ path: '/tmp/pv-verrou.png' });
await B2.click('#pvb .go'); await B2.fill('#box input', cA); await B2.click('#box .go'); await B2.waitForTimeout(300); ok('mauvais code refusé', await B2.evaluate(() => $('dlg').open)); await B2.fill('#box input', cB.toLowerCase().replace(/-/g, ' ')); await B2.click('#box .go'); await B2.waitForFunction(() => !$('dlg').open); await B2.waitForTimeout(500); ok('tout relu', (await B2.textContent('#msgs')).includes('Plutôt 20 h'));
// nouveau code sans changer de clé
await B2.evaluate(() => void pvActivate('code')); const cB2 = await enroll2(B2); ok('ancien code caché', await B.evaluate(async () => { await pvMyCode(); const t = $('box').innerText; close(); return t.includes('pas enregistré'); })); ok('code revu', await B2.evaluate(async () => { await pvMyCode(); return $('box').querySelector('.code').textContent.replace(/\u2060/g, ''); }) === cB2.replace(/^(.{14})-/, '$1')); await B2.waitForTimeout(300); await B2.screenshot({ path: '/tmp/pv-revoir.png' }); await B2.evaluate(() => close()); ok('code absent du serveur', !JSON.stringify([K, M]).includes(cB2.replace(/-/g, ''))); ok('même clé, autre code', K.filter((k) => k.u === 'b').length === 1 && cB2 !== cB);
async function enroll2(p) { return enroll(p, 'b'); }
// code perdu : la clé change, Vianney est prévenu et bloqué jusqu'à vérification
const B3 = await phone('b'); await B3.evaluate(() => open('p')); await B3.waitForTimeout(300); await B3.click('#pvb .go'); await B3.click('#box .err'); await B3.waitForTimeout(100); await B3.click('#box .err'); await enroll2(B3); ok('nouvelle clé', K.filter((k) => k.u === 'b').length === 2);
await B3.fill('#txt', 'Nouveau téléphone'); await B3.evaluate(() => $('comp').requestSubmit()); await B3.waitForTimeout(400);
await A.evaluate(() => { PV.keys = {}; return refresh(); }); await A.waitForTimeout(500); ok('alerte clé', (await A.textContent('#pvb')).includes('changé') && !(await A.textContent('#msgs')).includes('Nouveau téléphone')); await A.screenshot({ path: '/tmp/pv-change.png' });
ok('envoi bloqué', await A.evaluate(async () => (await post('p', { body: 'x' })) === false)); await A.click('#pvb .go'); await A.waitForTimeout(300); await A.screenshot({ path: '/tmp/pv-change2.png' }); await A.click('#box .go'); await A.waitForTimeout(600); ok('accepté', (await A.textContent('#msgs')).includes('Nouveau téléphone') && (await A.textContent('#msgs')).includes('Plutôt 20 h') && (await A.evaluate(() => $('pvb').hidden)));
// appel : mise en relation chiffrée
const sg = await A.evaluate(async () => { const log = []; PV.api.signal = async (c, d) => void log.push(d); const s = { myKey: PV.api.myKey, signal: async (c, d) => void log.push(d), pull: async () => ['active', [{ id: 1, sender: 'a', data: log[0] }, { id: 2, sender: 'b', data: { sdp: { type: 'offer', sdp: 'faux' } } }]] }; const keep = PV.api; const w = prive(s); PV.api = { ...keep }; call = { room: 'p' }; await w.signal(1, { t: 'accept' }); const r = await w.pull(1, 0); call = null; return [log[0], r[1].map((x) => x.data)]; });
ok('signal chiffré', !!sg[0].e && !JSON.stringify(sg[0]).includes('accept') && sg[1][0].t === 'accept' && !sg[1][1].sdp);
ok('aucun outil appelé', !(await A.evaluate(() => window.LEAK)) && !(await B.evaluate(() => window.LEAK)));
ok('conversation normale distincte', await A.evaluate(async () => { await open('n'); return !$('chat').classList.contains('pv') && $('pvb').hidden; }));
await A.evaluate(() => pvSettings()); await A.waitForTimeout(300); await A.screenshot({ path: '/tmp/pv-regl.png' });
await b.close(); web.close();
