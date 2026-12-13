const root=new URL(self.registration.scope);
const prefix='titan-preview-rc30:'+root.href+'::',key=prefix+'41abd9945c728c0b';
const urls=['index.html','preview.js','sheet.min.js','manifest.webmanifest','icon-192.png','icon-512.png'].map(x=>new URL(x,root).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(urls.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==key)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);if(u.origin!==root.origin||!u.pathname.startsWith(root.pathname))return;
 const id=r.mode==='navigate'&&[root.pathname,new URL(urls[0]).pathname].includes(u.pathname)?urls[0]:u.href;
 if(urls.includes(id))e.respondWith(caches.open(key).then(async c=>await c.match(id)||fetch(r)));
});
