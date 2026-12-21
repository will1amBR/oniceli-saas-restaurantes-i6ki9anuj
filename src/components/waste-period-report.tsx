import { useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, Loader2, Package, Trash2, TrendingDown } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { WasteLog } from '@/services/waste-logs'
import type { InventoryItem } from '@/services/inventory'

interface WastePeriodReportProps {
  wasteLogs: WasteLog[]
  inventory: InventoryItem[]
  loading: boolean
}

export type WastePeriod = '7' | '30' | 'month'

const PERIOD_LABEL: Record<WastePeriod, string> = {
  '7': 'Últimos 7 dias',
  '30': 'Últimos 30 dias',
  month: 'Mês atual',
}

interface RankRow {
  key: string
  name: string
  detail: string
  quantity: number
  unit: string
  cost: number
}

function cutoffFor(period: WastePeriod): string {
  const now = new Date()
  if (period === 'month') {
    return new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10)
  }
  const d = new Date(now)
  d.setDate(d.getDate() - (period === '7' ? 7 : 30))
  return d.toISOString().slice(0, 10)
}

function logDay(log: WasteLog): string {
  const raw = (log as any).date || (log as any).created || ''
  return String(raw).slice(0, 10)
}

const fmtBRL = (v: number) =>
  `R$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/**
 * Relatório de desperdício por período do dono: total em R$, ranking por
 * insumo e por motivo (Vencimento, Deterioração, Preparação), fonte waste_logs.
 */
export function WastePeriodReport({ wasteLogs, inventory, loading }: WastePeriodReportProps) {
  const [period, setPeriod] = useState<WastePeriod>('7')

  const invById = useMemo(() => {
    const map = new Map<string, InventoryItem>()
    inventory.forEach((i) => map.set(i.id, i))
    return map
  }, [inventory])

  const cutoff = cutoffFor(period)

  const periodLogs = useMemo(
    () => wasteLogs.filter((log) => logDay(log) >= cutoff),
    [wasteLogs, cutoff],
  )

  const totalLoss = useMemo(
    () => periodLogs.reduce((s, l) => s + (Number(l.financial_loss) || 0), 0),
    [periodLogs],
  )

  const byItem: RankRow[] = useMemo(() => {
    const agg = new Map<string, RankRow>()
    periodLogs.forEach((log) => {
      const inv = log.expand?.item_id as { name?: string; unit?: string } | undefined
      const local = invById.get(log.item_id)
      const name = inv?.name || local?.name || 'Insumo removido'
      const unit = inv?.unit || local?.unit || 'un'
      const key = log.item_id || name
      const existing = agg.get(key)
      const loss = Number(log.financial_loss) || 0
      const qty = Number(log.quantity) || 0
      if (existing) {
        existing.quantity += qty
        existing.cost += loss
      } else {
        agg.set(key, { key, name, detail: unit, quantity: qty, unit, cost: loss })
      }
    })
    return [...agg.values()].sort((a, b) => b.cost - a.cost)
  }, [periodLogs, invById])

  const byReason: RankRow[] = useMemo(() => {
    const agg = new Map<string, RankRow>()
    periodLogs.forEach((log) => {
      const reason = log.reason || 'Não informado'
      const existing = agg.get(reason)
      const loss = Number(log.financial_loss) || 0
      const qty = Number(log.quantity) || 0
      if (existing) {
        existing.quantity += qty
        existing.cost += loss
      } else {
        agg.set(reason, {
          key: reason,
          name: reason,
          detail: `${periodLogs.filter((l) => (l.reason || 'Não informado') === reason).length} registro(s)`,
          quantity: qty,
          unit: 'un',
          cost: loss,
        })
      }
    })
    return [...agg.values()].sort((a, b) => b.cost - a.cost)
  }, [periodLogs])

  const maxReasonCost = byReason[0]?.cost ?? 0

  return (
    <Card className="rounded-2xl border-border/60 shadow-sm">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
        <div>
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-rose-600" />
            Relatório de Desperdício por Período
          </CardTitle>
          <CardDescription className="text-xs">
            Total em R$, ranking por insumo e por motivo — fonte: registros de desperdício
            (waste_logs dos fechamentos)
          </CardDescription>
        </div>
        <Tabs value={period} onValueChange={(v) => setPeriod(v as WastePeriod)}>
          <TabsList className="bg-muted/70 p-1 rounded-xl h-9">
            <TabsTrigger value="7" className="rounded-lg text-xs font-bold px-3">
              7 dias
            </TabsTrigger>
            <TabsTrigger value="30" className="rounded-lg text-xs font-bold px-3">
              30 dias
            </TabsTrigger>
            <TabsTrigger value="month" className="rounded-lg text-xs font-bold px-3">
              Mês
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando relatório de desperdício...
          </div>
        ) : (
          <>
            {/* Total do período */}
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-900 flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  Perda total ({PERIOD_LABEL[period]})
                </p>
                <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono">
                  {fmtBRL(totalLoss)}
                </p>
              </div>
              <Badge
                variant="outline"
                className="text-[11px] font-bold bg-white/70 dark:bg-rose-950/50 border-rose-300 dark:border-rose-800"
              >
                {periodLogs.length} registro{periodLogs.length === 1 ? '' : 's'}
              </Badge>
            </div>

            {periodLogs.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Nenhum desperdício registrado em {PERIOD_LABEL[period].toLowerCase()}. 🎉
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Ranking por insumo */}
                <div className="space-y-1.5">
                  <p className="text-sm font-bold flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-rose-500" />
                    Ranking por insumo
                  </p>
                  {byItem.slice(0, 8).map((row, idx) => (
                    <div
                      key={row.key}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <div
                        className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center font-black text-xs ${
                          idx === 0
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {idx + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm truncate">{row.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.quantity.toFixed(2).replace('.', ',')} {row.unit}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-sm text-rose-600 dark:text-rose-400 shrink-0">
                        {fmtBRL(row.cost)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Ranking por motivo */}
                <div className="space-y-1.5">
                  <p className="text-sm font-bold flex items-center gap-1.5">
                    <TrendingDown className="h-4 w-4 text-amber-500" />
                    Ranking por motivo
                  </p>
                  {byReason.map((row, idx) => (
                    <div
                      key={row.key}
                      className="p-2.5 rounded-xl border border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center font-black text-xs ${
                            idx === 0
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {idx + 1}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-sm truncate">{row.name}</p>
                          <p className="text-[11px] text-muted-foreground">{row.detail}</p>
                        </div>
                        <span className="font-mono font-bold text-sm text-amber-600 dark:text-amber-400 shrink-0">
                          {fmtBRL(row.cost)}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${idx === 0 ? 'bg-amber-500' : 'bg-amber-400/60'}`}
                          style={{
                            width: `${maxReasonCost > 0 ? (row.cost / maxReasonCost) * 100 : 0}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
