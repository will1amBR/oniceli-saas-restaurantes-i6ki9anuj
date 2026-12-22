import { useCallback, useEffect, useState } from 'react'
import { Download, Share, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type Platform = 'android' | 'ios' | 'other'

function detectPlatform(): Platform {
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document))
    return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'other'
}

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    (window.navigator as { standalone?: boolean }).standalone === true
  )
}

/** Estado compartilhado do prompt de instalação (um listener global só). */
let deferredPrompt: BeforeInstallPromptEvent | null = null
const listeners = new Set<(available: boolean) => void>()

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  deferredPrompt = event as BeforeInstallPromptEvent
  listeners.forEach((listener) => listener(true))
})
window.addEventListener('appinstalled', () => {
  deferredPrompt = null
  listeners.forEach((listener) => listener(false))
})

function useInstallPrompt(): boolean {
  const [available, setAvailable] = useState(() => deferredPrompt !== null)
  useEffect(() => {
    listeners.add(setAvailable)
    return () => {
      listeners.delete(setAvailable)
    }
  }, [])
  return available
}

function useInstalled(): boolean {
  const [installed, setInstalled] = useState(isStandalone)
  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)')
    const onChange = () => setInstalled(isStandalone())
    mq.addEventListener('change', onChange)
    window.addEventListener('appinstalled', onChange)
    return () => {
      mq.removeEventListener('change', onChange)
      window.removeEventListener('appinstalled', onChange)
    }
  }, [])
  return installed
}

interface InstallPwaBannerProps {
  /** posição na tela: topo (dashboards) ou faixa inferior fixa (cardápio do cliente) */
  variant?: 'inline' | 'floating'
  className?: string
}

/** Banner "Instalar app": Android usa o prompt nativo; iOS mostra o caminho
 * real do Safari (Compartilhar → Adicionar à Tela de Início); desktop oculto. */
export function InstallPwaBanner({ variant = 'inline', className }: InstallPwaBannerProps) {
  const promptAvailable = useInstallPrompt()
  const installed = useInstalled()
  const [platform] = useState<Platform>(detectPlatform)
  const [iosDismissed, setIosDismissed] = useState(false)
  const [installing, setInstalling] = useState(false)

  const install = useCallback(async () => {
    if (!deferredPrompt) return
    setInstalling(true)
    try {
      await deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        deferredPrompt = null
        listeners.forEach((listener) => listener(false))
      }
    } finally {
      setInstalling(false)
    }
  }, [])

  // Regras de exibição: instalado → nunca; desktop → nunca; Android só com
  // prompt nativo disponível; iOS instrução fixa (dispensável).
  const show =
    !installed && platform !== 'other' && (platform === 'android' ? promptAvailable : !iosDismissed)
  if (!show) return null

  if (platform === 'ios') {
    return (
      <aside
        className={cn(
          variant === 'floating' ? 'fixed inset-x-3 bottom-3 z-50' : 'mb-4',
          'rounded-2xl border border-emerald-200 bg-white/95 p-4 shadow-lg backdrop-blur dark:border-emerald-900 dark:bg-slate-900/95',
          className,
        )}
        aria-label="Instalar app Oniceli no iPhone ou iPad"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
            <Download className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground">Instale o Oniceli</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              No Safari, toque em{' '}
              <Share className="inline h-3.5 w-3.5 -translate-y-px" aria-hidden="true" />{' '}
              <strong>Compartilhar</strong> e depois em{' '}
              <Plus className="inline h-3.5 w-3.5 -translate-y-px" aria-hidden="true" />{' '}
              <strong>Adicionar à Tela de Início</strong>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIosDismissed(true)}
            aria-label="Dispensar instruções de instalação"
            className="shrink-0 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-emerald-500"
          >
            ✕
          </button>
        </div>
      </aside>
    )
  }

  return (
    <aside
      className={cn(
        variant === 'floating' ? 'fixed inset-x-3 bottom-3 z-50' : 'mb-4',
        'rounded-2xl border border-emerald-200 bg-white/95 p-4 shadow-lg backdrop-blur dark:border-emerald-900 dark:bg-slate-900/95',
        className,
      )}
      aria-label="Instalar app Oniceli"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
          <Download className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-foreground">Instale o Oniceli</p>
          <p className="text-xs text-muted-foreground">
            Acesso rápido na tela inicial, sem loja de aplicativos.
          </p>
        </div>
        <Button
          type="button"
          onClick={install}
          disabled={installing}
          className="h-12 min-w-[140px] rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-base font-semibold text-white shadow-md transition-transform active:scale-95"
        >
          {installing ? 'Instalando…' : 'Instalar app'}
        </Button>
      </div>
    </aside>
  )
}
