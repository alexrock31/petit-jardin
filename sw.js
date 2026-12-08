const CACHE='petit-jardin-v1';
const SHELL=['./','index.html','app.js','manifest.webmanifest','lib/three.module.min.js','lib/three.core.min.js','icon-192.png','icon-512.png','icon-maskable-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
/* réseau d'abord (dernière version dès qu'il y a internet), cache si hors ligne */
self.addEventListener('fetch',e=>{
  const r=e.request; if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    e.respondWith((async()=>{
      const c=await caches.open(CACHE); const nav=r.mode==='navigate'; const key=nav?'index.html':new Request(u.pathname);
      try{
        const net=fetch(nav?u.pathname:r,{cache:'no-cache'});
        const res=await Promise.race([net,new Promise((_,rej)=>setTimeout(()=>rej(new Error('lent')),4000))]);
        if(res&&res.ok)c.put(key,res.clone());
        return res;
      }catch(err){const hit=await c.match(key,{ignoreSearch:true});return hit||Response.error();}
    })());
  } else if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.open(CACHE).then(async c=>{
      const hit=await c.match(r); if(hit)return hit;
      try{const res=await fetch(r);c.put(r,res.clone());return res;}catch(err){return new Response('',{status:504});}
    }));
  }
});
