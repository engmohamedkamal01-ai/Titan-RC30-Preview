const prefix='titan-preview-rc30:'+self.registration.scope,cacheName=prefix+'-a0cd5c79f5f488';
const root=new URL(self.registration.scope);
const assets=['index.html','manifest.webmanifest','icon-192.png','icon-512.png','sheet.min.js','favicon.png','apple-touch-icon.png','maskable-192.png','maskable-512.png','ocr/tesseract.min.js','ocr/worker.min.js','ocr/eng.traineddata.gz','ocr/tesseract-core-lstm.wasm.js'].map(p=>new URL(p,root).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('message',e=>{if(e.data==='activate')e.waitUntil(self.skipWaiting())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(prefix+'-')&&k!==cacheName)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);if(u.origin!==root.origin)return;
 const key=r.mode==='navigate'&&[root.pathname,new URL(assets[0]).pathname].includes(u.pathname)?assets[0]:u.href;
 if(assets.includes(key))e.respondWith(caches.open(cacheName).then(async c=>await c.match(key)||fetch(r)));
});
