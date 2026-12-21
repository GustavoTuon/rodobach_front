const cacheName='norte-road-shell-v1';
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
function asset(url){
  const u=new URL(url,self.location.origin);
  return u.origin===self.location.origin && !u.pathname.startsWith('/api/') &&
    (/^\/(assets|icons|brand|src|node_modules\/(?:\.vite|vite))\//.test(u.pathname) || /^\/(?:@vite\/client|@react-refresh|tweaks-panel.jsx|manifest.webmanifest|[^/]+\.css)$/.test(u.pathname));
}
self.addEventListener('message',event=>{
  if(event.data?.type!=='road-cache')return;
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await Promise.allSettled(['/',...event.data.urls.filter(asset)].map(url=>cache.add(url)));
  })());
});
self.addEventListener('fetch',event=>{
  const r=event.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||(!asset(r.url)&&u.pathname!=='/'))return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    try{
      const response=await fetch(r);
      if(response.ok && !response.redirected && (u.pathname==='/' || !response.headers.get('content-type')?.includes('text/html')))await cache.put(r,response.clone()).catch(()=>{});
      return response;
    }catch(error){
      const saved=await cache.match(r,{ignoreVary:true});
      if(saved)return saved;
      throw error;
    }
  })());
});
