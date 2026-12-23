// Connecteur Claude : autorisation, réglages, exclusion, brouillons ; et ouverture d'une conversation déjà remplie
import { chromium, devices } from 'playwright'; import { readFileSync } from 'fs'; import { createServer } from 'http';
const D = '..', html = readFileSync(D + '/index.html', 'utf8').replace(/SUPABASE_URL = ".*?"/, 'SUPABASE_URL = ""').replace(/\n\{\n([\s\S]*)\n\}\s*<\/script>/, (_, x) => '\n' + x + '\n</script>');
const srv = createServer((q, r) => { const f = q.url.split(/[?#]/)[0].slice(1) || 'index.html'; try { r.setHeader('content-type', f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/png'); r.end(f === 'index.html' ? html : readFileSync(D + '/' + f)); } catch { r.statusCode = 404; r.end(); } }).listen(8954);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ok = (n, v) => { if (!v) { console.log('ERR', n); process.exitCode = 1; } };
for (const loc of ['fr-CH', 'it-CH']) {
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1, locale: loc }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', loc, e.message));
  await p.goto('http://localhost:8954/'); await p.waitForTimeout(1200);
  const g = await p.evaluate(async () => { if ($('dlg').open) close(); localStorage.tip = 1; window.ETAT = { allowed: true, since: null, used: null, off: [], drafts: {} }; window.LOG = []; window.GO = [];
    Object.assign(api, { mcpState: async () => structuredClone(ETAT), mcpCode: async (...a) => (LOG.push(['code', ...a]), 'c0de'), mcpStop: async () => void (ETAT.since = null), mcpRoom: async (r, v) => void (ETAT.off = v ? [] : [r]), mcpDone: async (r) => void (delete ETAT.drafts[r], LOG.push(['done', r])) });
    return rooms.find((r) => r.is_group).id; });
  const Q = 'response_type=code&client_id=claude&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback&state=a%2Bb%3D&code_challenge=' + 'x'.repeat(43) + '&code_challenge_method=S256&resource=https%3A%2F%2Fsmyxuhstcweeupmajjif.supabase.co%2Ffunctions%2Fv1%2Fconnecteur';
  const read = (q) => p.evaluate((q) => mcpRead(new URLSearchParams(q)), q);
  ok('demande lue', (await read(Q)).ok); ok('retour piégé', !(await read(Q.replace('claude.ai', 'claude.ai.mechant.example'))).ok); ok('autre ressource', !(await read(Q.replace('connecteur', 'push'))).ok); ok('sans PKCE', !(await read(Q.replace('S256', 'plain'))).ok); ok('page normale', (await read('title=x')) === null); ok('retour Google', (await read('code=abc')) === null);
  await p.evaluate((q) => mcpConsent(mcpRead(new URLSearchParams(q))), Q); await p.waitForTimeout(300); const t = await p.textContent('#box'); await p.screenshot({ path: `/tmp/mcp-accord-${loc}.png` });
  ok('accord', loc === 'fr-CH' ? t.includes('Autoriser Claude') && t.includes('conversations privées') : t.includes('Autorizzare Claude') && !/[Vv]os |brouillon/.test(t));
  await p.route('https://claude.ai/**', (r) => { ok('retour à Claude', r.request().url() === 'https://claude.ai/api/mcp/auth_callback?code=c0de&state=a%2Bb%3D'); r.fulfill({ status: 204 }); }); await p.click('#box .go'); await p.waitForTimeout(400); ok('code demandé', (await p.evaluate(() => LOG[0]?.[2])) === 'x'.repeat(43));
  await p.evaluate(async (q) => { ETAT.allowed = false; await mcpConsent(mcpRead(new URLSearchParams(q))); }, Q); ok('compte non ouvert', !(await p.textContent('#box')).includes('Autoriser')); await p.evaluate(() => { ETAT.allowed = true; close(); });
  // Réglages
  await p.evaluate(async () => { await loadMcp(); mcpUI(); }); await p.waitForTimeout(250); await p.screenshot({ path: `/tmp/mcp-adresse-${loc}.png` }); ok('adresse', (await p.textContent('#box')).includes('/functions/v1/connecteur')); await p.evaluate(() => close());
  await p.evaluate(async () => { ETAT.since = ETAT.used = new Date().toISOString(); await loadMcp(); }); await p.click('[data-t=me]'); await p.waitForTimeout(300); await p.screenshot({ path: `/tmp/mcp-reglages-${loc}.png` }); ok('ligne', (await p.textContent('#pane')).includes(loc === 'fr-CH' ? 'Branché' : 'Collegato')); await p.click('[data-t=chat]');
  // Ouverture déjà remplie, même si le réseau est lent
  await p.waitForTimeout(1200); await p.evaluate(() => { window.OM = api.msgs; api.msgs = async (...a) => { await new Promise((r) => setTimeout(r, 1500)); return OM(...a); }; });
  ok('déjà remplie', await p.evaluate((g) => { open(g); return $('msgs').children.length > 1; }, g)); await p.evaluate(() => { api.msgs = OM; }); await p.waitForTimeout(1700);
  // Exclusion
  await p.evaluate(() => $('title').click()); await p.waitForTimeout(250); const lab = p.locator('#box .ck', { hasText: loc === 'fr-CH' ? 'Accessible à mon Claude' : 'Accessibile al mio Claude' }); await p.screenshot({ path: `/tmp/mcp-fiche-${loc}.png` }); await lab.locator('input').click(); await p.waitForTimeout(150); ok('exclue', (await p.evaluate(() => ETAT.off[0])) === g); await p.evaluate(() => { ETAT.off = []; close(); });
  // Brouillons
  await p.evaluate(async (g) => { ETAT.drafts[g] = 'Oui, samedi à 14 h.'; await loadMcp(); }, g); ok('brouillon dans le champ', (await p.inputValue('#txt')) === 'Oui, samedi à 14 h.'); await p.waitForTimeout(150); await p.screenshot({ path: `/tmp/mcp-brouillon-${loc}.png` });
  const n = await p.evaluate(() => msgs.length); ok('pas envoyé', n === (await p.evaluate(() => msgs.filter((m) => !/samedi/.test(m.body || '')).length)));
  await p.evaluate(() => $('comp').requestSubmit()); await p.waitForTimeout(500); ok('envoyé puis oublié', await p.evaluate((g) => /samedi/.test(msgs.at(-1).body) && !ETAT.drafts[g] && $('txt').value === '', g));
  await p.fill('#txt', 'Mon texte'); await p.evaluate(async (g) => { ETAT.drafts[g] = 'Autre'; await loadMcp(); }, g); ok('texte gardé', (await p.inputValue('#txt')) === 'Mon texte'); await p.click('#toast button'); ok('remplacé', (await p.inputValue('#txt')) === 'Autre'); await p.fill('#txt', ''); await p.waitForTimeout(150); ok('effacé', await p.evaluate((g) => !ETAT.drafts[g], g));
  await p.click('#back'); await p.waitForTimeout(400); await p.evaluate(async (g) => { ETAT.drafts[g] = 'x'; await loadMcp(); }, g); ok('liste', (await p.textContent('#rooms')).includes('✎')); await p.evaluate(async () => { ETAT.since = ETAT.used = null; await loadMcp(); });
}
process.exit();
