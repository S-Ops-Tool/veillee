// Réseau d'abord ; la copie locale ne sert que hors connexion.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // La page elle-même est toujours revérifiée, pour ouvrir la dernière version
  e.respondWith((e.request.mode==='navigate'?fetch(e.request.url,{cache:'no-cache'}):fetch(e.request)).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open('v1').then(k=>k.put(e.request,c)))}return r}).catch(async()=>await caches.match(e.request)||Response.error()));
});
// Notifications
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch{}
  const call=!!d.call,id=d.room||'test';
  e.waitUntil((async()=>{
    // Un message (appel manqué, par exemple) remplace la notification d'appel de la même conversation
    if(!call&&d.room)(await self.registration.getNotifications({tag:'call-'+id})).forEach(n=>n.close());
    if(typeof d.badge==='number')try{await(d.badge?navigator.setAppBadge?.(d.badge):navigator.clearAppBadge?.())}catch{}
    await self.registration.showNotification(d.title||'Communication',{body:d.body||'Nouveau message',icon:'icon-192.png',badge:'badge-96.png',tag:(call?'call-':'')+id,renotify:true,data:{room:d.room},
      ...(call?{requireInteraction:true,vibrate:[600,300,600,300,600,300,600,300,600,300,600]}:{})});
  })());
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();const room=e.notification.data?.room;
  e.waitUntil((async()=>{
    const w=(await clients.matchAll({type:'window',includeUncontrolled:true}))[0];
    if(w){if(room)w.postMessage({room});return w.focus()}
    return clients.openWindow('./'+(room?'#r='+room:''));
  })());
});
