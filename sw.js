// Réseau d'abord ; la copie locale ne sert que hors connexion.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open('v1').then(k=>k.put(e.request,c)))}return r}).catch(async()=>await caches.match(e.request)||Response.error()));
});
// Notifications
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch{}
  e.waitUntil(self.registration.showNotification(d.title||'Communication',{body:d.body||'Nouveau message',icon:'icon-180.png',badge:'icon-180.png',tag:d.room||'test',renotify:true,data:{room:d.room}}));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const room=e.notification.data?.room;
  e.waitUntil((async()=>{
    const w=(await clients.matchAll({type:'window',includeUncontrolled:true}))[0];
    if(w){if(room)w.postMessage({room});return w.focus()}
    return clients.openWindow('./'+(room?'#r='+room:''));
  })());
});
