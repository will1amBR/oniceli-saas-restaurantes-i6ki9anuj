/* Registro do service worker: produção apenas (o dev server do Vite não
 * serve /sw.js e não deve ser poluído com cache). */
export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  if (import.meta.env.DEV) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('[pwa] falha ao registrar o service worker', error)
    })
  })
}
