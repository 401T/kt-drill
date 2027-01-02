// Everything is stored on the first visit; after that no network is needed.
const V='kt-f2ed7988df', FILES=["./","style.css","app.js","boot.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","data/meta.json","data/check-16f8f86a.bin","data/bank-f1987961.bin","data/fonts-f9bdd36a.bin"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x.startsWith('kt-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
// Another app on this address may clear shared storage: put back whatever is missing when the page is opened.
const refill=async()=>{const c=await caches.open(V);for(const f of FILES) if(!await c.match(f)) await c.add(new Request(f,{cache:'reload'}))};
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin) return;
  if(e.request.mode==='navigate') e.waitUntil(refill().catch(()=>{}));
  e.respondWith((async()=>{const c=await caches.open(V);
    const hit=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await c.match('./'):null);
    return hit||fetch(e.request)})());
});
