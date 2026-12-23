// Appels de groupe : 5 téléphones, un faux serveur en mémoire, de vraies connexions WebRTC. Puis « Signaler un problème ».
import { chromium, devices } from 'playwright'; import { readFileSync } from 'fs'; import { createServer } from 'http';
const D = '..', html = readFileSync(D + '/index.html', 'utf8').replace(/SUPABASE_URL = ".*?"/, 'SUPABASE_URL = ""').replace(/\n\{\n([\s\S]*)\n\}\s*<\/script>/, (_, x) => '\n' + x + '\n</script>');
const web = createServer((q, r) => { const f = q.url.split(/[?#]/)[0].slice(1) || 'index.html'; try { r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/png'); r.end(f === 'index.html' ? html : readFileSync(D + '/' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(8951);
const ok = (n, v) => { if (!v) { console.log('ERR', n); process.exitCode = 1; } };
let C = null, sig = [], n = 0, W = new Map(); const msgs = []; const age = 20e3;
const purge = () => { if (!C) return null; for (const [u, w] of W) if (Date.now() - w.at > age) W.delete(u); if (!W.size) { msgs.push(C.t0 ? 'durée' : 'manqué'); C = null; sig = []; } return C; };
const enter = (u, s) => { if (!W.has(u) && W.size >= 4) return 'full'; W.set(u, { s, at: Date.now() }); if (W.size > 1) C.t0 ??= Date.now(); return 'ok'; };
const S = {
  gStart: (u, r, video, s) => { purge(); const neuf = !C; C ??= { id: 'c' + ++n, video, caller: u, at: Date.now() }; return { id: C.id, video: C.video, new: neuf, state: enter(u, s) }; },
  gJoin: (u, c, s) => (purge()?.id === c ? enter(u, s) : 'ended'),
  gPull: (u, c, s, a) => { if (C?.id !== c) return { state: 'ended' }; const w = W.get(u); if (w?.s !== s) return { state: 'out' }; w.at = Date.now(); return { state: 'active', t0: C.t0, who: [...W].filter(([k, x]) => k !== u && Date.now() - x.at < age).map(([k, x]) => ({ u: k, s: x.s })), sig: sig.filter((x) => x.to === u && x.id > a) }; },
  gSig: (u, c, to, d) => { sig.push({ id: ++n, u, to, d }); },
  gLeave: (u, c, s) => { if (W.get(u)?.s === s) { W.delete(u); purge(); } },
  gLive: () => (purge() ? { id: C.id, video: C.video, who: [...W.keys()] } : null),
  gRing: (u) => (C && C.caller !== u && !W.has(u) && Date.now() - C.at < 45e3 ? { id: C.id, room_id: 'g', video: C.video, caller: C.caller } : null),
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
const P = {}; const N = { a: 'Anna', b: 'Bruno', c: 'Chloé', d: 'David', e: 'Emma' };
for (const u in N) {
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: u === 'b' ? 'de-CH' : 'fr-CH', permissions: ['camera', 'microphone'] }), p = (P[u] = await c.newPage());
  p.on('pageerror', (e) => console.log('ERR', u, e.message));
  await p.exposeFunction('srv', async (f, ...a) => S[f](u, ...a) ?? null);
  await p.goto('http://localhost:8951/'); await p.waitForTimeout(500);
  await p.evaluate(async ([u, N, F]) => { me = u; people = N; bots = new Set(); for (const f of F) api[f] = (...a) => srv(f, ...a); const r = rooms.find((r) => r.is_group); r.id = 'g'; r.name = 'Famille'; r.reads = Object.fromEntries(Object.keys(N).map((k) => [k, new Date().toISOString()])); api.rooms = async () => rooms; api.msgs = async () => []; api.people = async () => N; api.dial = async () => {}; api.ringing = async () => null; await open('g'); }, [u, N, Object.keys(S)]);
}
const conn = (u) => P[u].evaluate(() => (call ? [...call.P.values()].filter((p) => p.pc.connectionState === 'connected').length : -1));
const until = async (f, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; ) { if (await f()) return true; await new Promise((r) => setTimeout(r, 300)); } return false; };
ok('bouton caméra visible', await P.a.evaluate(() => !$('calls').hidden));
await P.a.click('#cv'); await P.a.waitForTimeout(300); await P.a.click('#box .go'); ok('a est entrée', await until(() => W.has('a')));
await P.b.evaluate(() => incoming()); await P.b.waitForTimeout(400); await P.b.screenshot({ path: '/tmp/g1.png' });
ok('sonnerie', (await P.b.evaluate(() => $('call').innerText)).includes('Anna')); await P.b.click('#call .ok');
ok('2 reliés', await until(async () => (await conn('a')) === 1 && (await conn('b')) === 1));
await P.c.evaluate(() => gLive(true)); await P.c.waitForTimeout(300); await P.c.screenshot({ path: '/tmp/g2.png' }); ok('bandeau', await P.c.evaluate(() => !$('glv').hidden)); ok('largeur', await P.c.evaluate(() => $('cv').getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth)); await P.c.click('#glv');
await P.d.evaluate(() => gLive(true)); await P.d.click('#glv');
ok('4 reliés', await until(async () => (await Promise.all(['a', 'b', 'c', 'd'].map(conn))).every((x) => x === 3), 25000));
await P.a.waitForTimeout(1500); await P.a.screenshot({ path: '/tmp/g3.png' });
ok('images reçues', await P.a.evaluate(() => [...document.querySelectorAll('#gtl video')].length === 4 && [...document.querySelectorAll('#gtl video')].every((v) => v.videoWidth > 0)));
await P.e.evaluate(() => gLive(true)); await P.e.click('#glv'); await P.e.waitForTimeout(900); ok('complet', await P.e.evaluate(() => !call && document.body.innerText.includes('complet')));
await P.d.click('#call .no'); ok('3 après départ', await until(async () => (await conn('a')) === 2));
W.delete('c'); ok('retour de veille', await until(async () => (await conn('a')) === 2 && (await conn('c')) === 2 && W.has('c'), 25000));
await P.a.screenshot({ path: '/tmp/g4.png' });
ok('5e peut entrer', await P.e.evaluate(() => gDial('g', true, null)).then(() => until(async () => (await conn('e')) === 3, 25000)));
for (const u of ['a', 'b', 'c', 'e']) await P[u].evaluate(() => hang()); await P.a.waitForTimeout(500);
ok('fin ' + msgs, !C && msgs.join() === 'durée' && (await P.a.evaluate(() => $('call').hidden && !call)));
// audio, refus, sans réponse
await P.a.evaluate(() => gDial('g', false)); await P.b.evaluate(() => incoming()); await P.b.waitForTimeout(400); await P.b.click('#call .no'); ok('refus', await P.b.evaluate(() => !call)); await P.b.evaluate(() => incoming()); await P.b.waitForTimeout(300); ok('ne resonne pas', await P.b.evaluate(() => !call));
await P.c.evaluate(() => gDial('g', true)); ok('audio relié', await until(async () => (await conn('c')) === 1)); ok('sans caméra', await P.c.evaluate(() => !call.video && !call.local.getVideoTracks().length)); await P.a.waitForTimeout(400); await P.a.screenshot({ path: '/tmp/g5.png' });
await P.a.evaluate(() => hang()); await P.c.evaluate(() => hang());
// signalement
await P.a.evaluate(() => { window.R = []; api.report = async (...a) => void R.push(a); reportUI(); }); await P.a.click('#box .go'); await P.a.fill('#box textarea', 'Le son coupe'); await P.a.waitForTimeout(300); await P.a.screenshot({ path: '/tmp/g6.png' }); await P.a.click('#box .go'); await P.a.waitForTimeout(300);
const R = await P.a.evaluate(() => R); ok('signalement', R.length === 1 && R[0][0] === 'Le son coupe' && R[0][1].version && R[0][1].telephone.startsWith('iPhone'));
await P.a.evaluate((R) => { api.reports = async () => [{ id: 1, u: 'b', name: 'Bruno', at: new Date().toISOString(), text: R[0], info: { ...R[1], erreurs: ['08:12:01 TypeError (ligne 12)'] }, done: false }]; api.reportDone = async () => {}; return reportsUI(); }, R[0]); await P.a.waitForTimeout(300); await P.a.screenshot({ path: '/tmp/g7.png' }); ok('liste', (await P.a.evaluate(() => $('box').innerText)).includes('Le son coupe'));
await b.close(); web.close();
