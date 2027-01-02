/* ═══════════════════════════════════════════════════════════
   GAMIFIED LIFE — SERVICE WORKER
   Estratégia: cache-first para o shell do app, com atualização
   em segundo plano (stale-while-revalidate) e fallback de rede.
   ═══════════════════════════════════════════════════════════ */

const CACHE_NAME = 'gamified-life-v36';
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './ai.js',
  './fit.js',
  './sync.js',
  './admin.js',
  './social.js',
  './amigos.js',
  './perfil.js',
  './desafios.js',
  './comunidade.js',
  './hub.js',
  './rede.js',
  './cartao.js',
  './ia.js',
  './limpar.js',
  './produtividade.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Guarda cada ficheiro à parte: se um faltar, a instalação não falha
      .then((cache) => Promise.all(APP_SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  // Pedidos à nuvem (login/sincronização) nunca passam pela cache
  if (new URL(event.request.url).hostname.endsWith('supabase.co')) return;

  // Fontes externas (Google Fonts): tenta rede, sem quebrar o app se falhar
  if (event.request.url.includes('fonts.googleapis.com') || event.request.url.includes('fonts.gstatic.com')) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const networkFetch = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return networkResponse;
        })
        .catch(() => cachedResponse);

      return cachedResponse || networkFetch;
    })
  );
});
