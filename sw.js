/* State of HIStory — service worker do PWA.
   Guarda o código e o catálogo para abrir offline. Online, sempre busca
   a versão nova primeiro (network-first), para atualização publicada
   aparecer sem ficar preso em cache velho. Áudio, vídeo e arquivos
   upados pela pessoa NÃO passam por aqui: os upados ficam no
   IndexedDB do navegador, como já era. */
'use strict';

const CACHE = 'state-of-history-v85';
const CORE = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'i18n.js',
  'manifest.webmanifest',
  'icon.svg',
  'icon-maskable.svg',
  'data/catalog.js',
  'data/covers.js',
  'data/king-of-pop.js',
  'data/compilations.js',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  /* mídia grande e pedidos por trecho (Range) vão direto à rede */
  if (req.headers.has('range') || /\.(mp4|mp3|m4a|flac|wav|ogg)$/i.test(url.pathname)) return;

  /* no-cache: o GitHub Pages manda max-age=600, e sem revalidar o
     navegador servia index/app de até 10 minutos atrás depois de
     uma correção publicada — a pessoa recarregava e continuava no
     código velho. Revalidar mantém o offline (cache de reserva)
     sem prender atualização. */
  const fresh = () => req.mode === 'navigate'
    ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
    : fetch(req, { cache: 'no-cache' });
  event.respondWith(
    fresh()
      .then(res => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const home = await caches.match('index.html', { ignoreSearch: true });
          if (home) return home;
        }
        throw new Error('offline e sem cache para ' + url.pathname);
      })
  );
});
