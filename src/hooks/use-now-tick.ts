import { useState, useEffect } from 'react'

/**
 * Relógio que dispara a cada intervalo (padrão: 30s) para re-render de
 * cronômetros de KDS sem re-renderizar a cada frame. Respeita reduced motion
 * de forma implícita: apenas atualiza texto, sem animar nada por si só.
 */
export function useNowTick(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    // Atualiza também quando a aba/volta ao foco (tablet de cozinha dorme muito)
    const onVisible = () => {
      if (document.visibilityState === 'visible') setNow(Date.now())
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])

  return now
}
