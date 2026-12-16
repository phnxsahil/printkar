var VERSION = 'printkar-v1';
var ASSETS = [
  '/printkar/',
  '/printkar/index.html',
  '/printkar/manifest.webmanifest',
  '/printkar/icons/icon-192.png',
  '/printkar/icons/icon-512.png'
];

self.addEventListener('install', function(e){
  e.waitUntil(caches.open(VERSION).then(function(c){ return c.addAll(ASSETS); }).catch(function(){}).then(function(){ return self.skipWaiting(); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){
      if(k !== VERSION && k.indexOf('shared-') !== 0) return caches.delete(k);
    }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  var req = e.request;
  var url = new URL(req.url);

  if(req.method === 'POST' && url.pathname === '/printkar/share-target'){
    e.respondWith((async function(){
      try{
        var form = await req.formData();
        var files = form.getAll('file').filter(function(f){ return f && f.size; });
        if(files.length){
          var name = 'shared-' + Date.now();
          var c = await caches.open(name);
          for(var i = 0; i < files.length; i++){
            var f = files[i];
            await c.put('/shared-file', new Response(f, {
              headers: {
                'content-type': f.type || 'application/octet-stream',
                'x-filename': encodeURIComponent(f.name || 'shared')
              }
            }));
            if(i < files.length - 1){
              c = await caches.open(name + '-' + i);
            }
          }
        }
      }catch(err){}
      return Response.redirect('/printkar/?shared=1', 303);
    })());
    return;
  }

  if(req.method !== 'GET') return;

  if(req.mode === 'navigate'){
    e.respondWith(fetch(req).catch(function(){ return caches.match('/printkar/index.html'); }));
    return;
  }

  e.respondWith(caches.match(req).then(function(hit){
    return hit || fetch(req).then(function(res){
      if(res && res.status === 200 && url.origin === location.origin){
        var copy = res.clone();
        caches.open(VERSION).then(function(c){ c.put(req, copy); });
      }
      return res;
    }).catch(function(){ return hit; });
  }));
});
