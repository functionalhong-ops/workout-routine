/* build: 2027-01-02-notch-goal */
self.addEventListener('install',e=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.map(k=>caches.delete(k)))).then(()=>clients.claim()).then(()=>self.registration.unregister())));
self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request,{cache:'no-store'}))});
