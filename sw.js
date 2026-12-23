// Bewaart de portal op de telefoon, zodat hij ook zonder bereik opent.
// Pagina: eerst netwerk (altijd de nieuwste versie), anders uit de cache.
const C='fe-portal-v18',FILES=['./','./index.html','./speedtest.js','./manifest.webmanifest','./icon-180.png','./icon-512.png','./meterkast.html','./meterkast.webmanifest','./icon-mk-180.png','./icon-mk-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)));self.skipWaiting();});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x))))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match(u.pathname.endsWith('meterkast.html')?'./meterkast.html':'./index.html'))));});
