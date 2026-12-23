import {chromium,devices} from 'playwright';import fs from 'fs';import http from 'http';import vm from 'vm';
// service worker simulé
const H={},shown=[],closed=[];let badge;const self_={addEventListener:(k,f)=>H[k]=f,registration:{showNotification:async(t,o)=>shown.push([t,o]),getNotifications:async({tag})=>[{close:()=>closed.push(tag)}]}};
vm.runInNewContext(fs.readFileSync('../sw.js','utf8'),{self:self_,clients:{},navigator:{setAppBadge:async n=>badge=n,clearAppBadge:async()=>badge=0},location:{},caches:{},URL,Response});
const push=async d=>{let p;H.push({data:{json:()=>d},waitUntil:x=>p=x});await p};
await push({title:'Anna',body:'3 nouveaux messages\nCoucou',room:'r1',badge:5});console.log('sw message',shown[0][0],shown[0][1].tag,'pastille',badge,'ferme',closed);await push({title:'Anna',body:'Appel',room:'r1',call:true});console.log('sw appel',shown[1][1].tag,shown[1][1].requireInteraction);
const src=fs.readFileSync('../index.html','utf8').replace(/SUPABASE_URL = ".*?"/,'SUPABASE_URL = ""');
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(q.url==='/'?src:q.url==='/avant'?'avant':'')}).listen(8139);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome'}),c=await b.newContext({locale:"fr-CH",...devices['Pixel 7'],defaultBrowserType:undefined,deviceScaleFactor:1}),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.addInitScript('localStorage.tip=1');await p.goto('http://localhost:8139/avant');await p.goto('http://localhost:8139/');const W=t=>p.waitForTimeout(t);await W(500);
for(let i=0;i<3;i++){await p.locator('.row').filter({hasText:'Louis'}).tap();await W(500);await p.tap('#back');await W(500)}
console.log('CloseWatcher',await p.evaluate(()=>!!window.CloseWatcher),'conversation fermée',!(await p.locator('#app').getAttribute('class')||'').includes('open'));
await p.locator('.row').filter({hasText:'Louis'}).tap();await W(500);await p.tap('#wk');await W(400);console.log('panneau',await p.locator('#cm').isVisible());await p.keyboard.press('Escape');await W(300);console.log('fermé',await p.locator('#cm').isHidden(),'toujours dans la conversation',(await p.locator('#app').getAttribute('class')).includes('open'));
await p.goBack();await W(500);console.log('retour: liste',!(await p.locator('#app').getAttribute('class')||'').includes('open'),p.url());await p.goBack();await W(500);console.log('2e retour sort de l’app',p.url());await b.close();srv.close();
