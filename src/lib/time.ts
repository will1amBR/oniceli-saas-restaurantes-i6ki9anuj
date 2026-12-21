/**
 * Utilitários de tempo compartilhados pelos KDS (cozinha e bar).
 *
 * O PocketBase devolve datas no formato "2026-09-22 15:51:29.488Z" (espaço em
 * vez de "T"). O Chrome perdoa esse formato, mas o Safari/Firefox e alguns
 * WebViews Android retornam Invalid Date — o que gerava cronômetros absurdos
 * (ex.: "130026 min") quando o parse falhava em volta do epoch/UTC.
 */

/** Converte uma data do PocketBase (qualquer variante) em Date válida ou null. */
export function parsePbDate(value?: string | null): Date | null {
  if (!value) return null
  let str = String(value).trim()
  if (!str) return null
  // Normaliza "2026-09-22 15:51:29.488Z" -> "2026-09-22T15:51:29.488Z"
  str = str.replace(' ', 'T')
  let d = new Date(str)
  if (Number.isNaN(d.getTime())) {
    // Sem timezone: PocketBase grava em UTC — assume UTC explícito.
    d = new Date(`${str}Z`)
  }
  if (Number.isNaN(d.getTime())) {
    // Último recurso: "2026-09-22 15:51:29" (ms ausentes)
    const m = str.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/)
    if (m) d = new Date(`${m[1]}T${m[2]}.000Z`)
  }
  return Number.isNaN(d.getTime()) ? null : d
}

/** Diferença em minutos entre a data e agora (nunca negativa, NaN-proof). */
export function elapsedMinutes(value?: string | null, now: number = Date.now()): number {
  const d = parsePbDate(value)
  if (!d) return 0
  return Math.max(0, Math.floor((now - d.getTime()) / 60000))
}

/** Formata minutos de forma legível: "12 min", "1h 05min", "2h 03min". */
export function formatDuration(totalMin: number): string {
  const min = Math.max(0, Math.floor(totalMin))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${h}h ${String(m).padStart(2, '0')}min`
}
