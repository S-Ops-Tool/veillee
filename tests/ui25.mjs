import {chromium,devices} from 'playwright';import fs from 'fs';import http from 'http';
let src=fs.readFileSync('../index.html','utf8').replace(/SUPABASE_URL = ".*?"/,'SUPABASE_URL = ""').replace('if(DEMO||Date.now()-vt<(back?15e3:12e4))return','if(Date.now()-vt<(back?300:12e4))return');
let v='22',loads=0,up=false;const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];r.setHeader('content-type','text/html');if(u==='/'){loads++;r.end(up?src.replace('APPV = "22"','APPV = "23"'):src)}else r.end(u==='/version.txt'?v:'')}).listen(8140);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),c=await b.newContext({locale:"fr-CH",...devices['iPhone 13'],defaultBrowserType:undefined,deviceScaleFactor:1}),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript('localStorage.tip=1');await p.goto('http://localhost:8140/');const W=t=>p.waitForTimeout(t),back=async()=>{await W(400);await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await W(1200)};await W(500);
await back();console.log('même version, chargements',loads);
v='23';await p.locator('.row').filter({hasText:'Louis'}).tap();await W(500);await p.fill('#txt','brouillon');await back();console.log('message en cours: chargements',loads,'texte',await p.inputValue('#txt'),'bandeau',await p.getByText('Une nouvelle version').count());
await p.fill('#txt','');await back();console.log('page en cache ancienne: chargements',loads);await back();await back();console.log('pas de boucle: chargements',loads);
up=true;v='24';src=src.replace('APPV = "22"','APPV = "24"');await back();console.log('nouvelle version: chargements',loads,'APPV',await p.evaluate(()=>APPV).catch(()=>'n/a'));await back();console.log('stable',loads);await b.close();srv.close();
