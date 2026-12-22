/* Service worker do Oniceli — apenas recursos ESTÁTICOS do frontend.
 * REGRA CRÍTICA: chamadas ao backend PocketBase (*.internal.goskip.dev e
 * qualquer API) NUNCA passam pelo cache — pedidos em tempo real (KDS, bar,
 * garçom) precisam sempre da rede. Só estáticos do próprio app vão pro cache.
 */
const VERSION = 'v3'
const PRECACHE = `oniceli-precache-${VERSION}`
const RUNTIME = `oniceli-runtime-${VERSION}`
const OFFLINE_URL = '/offline.html'

/* Estáticos do shell — nomes estáveis, sem hash (index.html é revalidado por
 * network-first; os assets de build com hash são cacheados no runtime). */
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/oniceli-logo.svg',
  '/oniceli-icon-192.png',
  '/oniceli-icon-512.png',
  '/oniceli-icon-maskable-192.png',
  '/oniceli-icon-maskable-512.png',
  '/apple-touch-icon.png',
  '/favicon.ico',
  OFFLINE_URL,
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE)
      // addAll individual: um asset faltando não derruba o install inteiro
      await Promise.allSettled(
        PRECACHE_URLS.map((url) => cache.add(new Request(url, { cache: 'reload' }))),
      )
      await self.skipWaiting()
    })(),
  )
})

function isStaticAsset(url) {
  return (
    url.pathname.startsWith('/assets/') ||
    /\.(?:js|css|woff2?|ttf|otf|eot|png|jpe?g|gif|svg|webp|avif|ico|json)$/i.test(url.pathname)
  )
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // 1) BACKEND E TERCEIROS: nunca intercepta (PocketBase, fonts do Google, etc.)
  if (url.origin !== self.location.origin) return
  // 1b) Defesa extra: qualquer host de backend/configurado por env
  if (/internal\.goskip\.dev|goskip\.app\/api|pocketbase/i.test(request.url)) return

  // 2) Navegação (document): network-first com fallback offline
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request)
          const cache = await caches.open(RUNTIME)
          cache.put('/index.html', fresh.clone())
          return fresh
        } catch {
          const cached = await caches.match(request, { ignoreSearch: true })
          if (cached) return cached
          const shell = await caches.match('/index.html')
          if (shell) return shell
          const offline = await caches.match(OFFLINE_URL)
          return offline || Response.error()
        }
      })(),
    )
    return
  }

  // 3) Demais recursos: só cache para estáticos do próprio app
  if (!isStaticAsset(url)) return

  if (url.pathname.startsWith('/assets/')) {
    // assets de build com hash no nome — imutáveis: cache-first
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok) {
          const cache = await caches.open(RUNTIME)
          cache.put(request, response.clone())
        }
        return response
      })(),
    )
  } else {
    // estáticos públicos (ícones, manifest, logo) — stale-while-revalidate
    event.respondWith(
      (async () => {
        const cached = await caches.match(request)
        const fetchPromise = fetch(request)
          .then((response) => {
            if (response.ok) {
              const cache = caches.open(RUNTIME)
              cache.then((c) => c.put(request, response.clone()))
            }
            return response
          })
          .catch(() => undefined)
        return cached || (await fetchPromise) || Response.error()
      })(),
    )
  }
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.startsWith('oniceli-') && name !== PRECACHE && name !== RUNTIME)
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})
