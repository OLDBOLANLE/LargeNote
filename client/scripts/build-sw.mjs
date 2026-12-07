import { readdir, writeFile } from 'node:fs/promises';
const assets = (await readdir(new URL('../dist/assets/', import.meta.url))).map(
  (name) => `/assets/${name}`,
);
const version = 'largenote-' + Date.now();
await writeFile(
  new URL('../dist/sw.js', import.meta.url),
  `const CACHE=${JSON.stringify(version)};const ASSETS=${JSON.stringify(['/index.html', '/favicon.svg', ...assets])};self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)));self.skipWaiting();});self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('largenote-')&&k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim();});self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api')||u.pathname.startsWith('/socket.io'))return;if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.match('/index.html')));return;}e.respondWith(caches.match(e.request).then(hit=>hit||fetch(e.request)));});`,
);
