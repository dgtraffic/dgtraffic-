// 앱 파일과 한 번 들은 말씀을 저장해 오프라인에서도 열리게 합니다. 구조를 바꾸면 V를 올리세요.
const V = 'malsseum-v4', SOUND = 'malsseum-audio';
const FILES = ['./', 'style.css', 'js/app.js', 'js/world.js', 'js/voice.js', 'vendor/three.module.min.js', 'data/list.json', 'data/priests.json', 'data/choir.json',
  'manifest.webmanifest', 'icons/icon-192.png', 'img/peter.webp', 'img/sagrada.webp', 'img/milano.webp', 'img/peter-photo.webp', 'img/sagrada-photo.webp', 'img/milano-photo.webp'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('malsseum-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/audio/')) return;   // 음성은 app.js가 직접 저장
  // 브라우저가 10분까지 예전 파일을 다시 쓰면 새 화면과 예전 프로그램이 섞여 멈춘다. 매번 새것인지 서버에 확인한다
  e.respondWith(fetch(e.request, e.request.cache === 'reload' ? {} : { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(k => k.put(e.request, c))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
