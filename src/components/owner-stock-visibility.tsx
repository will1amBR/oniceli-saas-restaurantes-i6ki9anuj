import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Package,
  ArrowRightLeft,
  ShoppingCart,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  Loader2,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/hooks/use-auth'
import { useToast } from '@/hooks/use-toast'
import { getInventory, type InventoryItem } from '@/services/inventory'
import { createPurchaseOrdersFromSuggestions } from '@/services/bpo'
import { getDailyConsumptions, type DailyConsumptionRecord } from '@/services/daily-consumptions'
import { getWasteLogs } from '@/services/waste-logs'
import { useRealtime } from '@/hooks/use-realtime'

interface StockVisibilityItem {
  id: string
  name: string
  unit: string
  category: string
  realStock: number
  theoreticalStock: number
  suggestedReorder: number
  unitCost: number
  minStock: number
  coverageDays: number | null
  supplierName?: string
  supplierId?: string
}

/**
 * Painel do dono: visibilidade de estoque TEÓRICO vs REAL vs RECOMPRA sugerida.
 *
 * - Estoque REAL: campo `quantity` atual da collection `inventory` (após baixas dos hooks).
 * - Estoque TEÓRICO: estoque real + consumo real dos últimos N dias (daily_consumptions
 *   + waste_logs), ou seja, o que existiria se nada tivesse sido baixado.
 * - Recompra sugerida: média diária real de consumo × cobertura (lead time + 7 dias),
 *   menos o estoque atual — mesma fórmula usada no painel BPO.
 */
export function OwnerStockVisibilityPanel() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [consumptions, setConsumptions] = useState<DailyConsumptionRecord[]>([])
  const [wastes, setWastes] = useState<{ inventory_id: string; quantity: number }[]>([])
  const [loading, setLoading] = useState(true)
  const [creatingOrder, setCreatingOrder] = useState<string | null>(null)

  const DAYS = 14

  const loadData = async () => {
    if (!user?.id) return
    try {
      setLoading(true)
      const [inv, dcs, wls] = await Promise.all([
        getInventory(),
        getDailyConsumptions(user.id).catch(() => [] as DailyConsumptionRecord[]),
        getWasteLogs().catch(() => []),
      ])
      setInventory(inv)
      setConsumptions(dcs)
      setWastes(
        wls
          .filter((w) => w.inventory_id)
          .map((w) => ({ inventory_id: w.inventory_id, quantity: Number(w.quantity) || 0 })),
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  useRealtime('inventory', () => loadData())

  const days = DAYS

  const items = useMemo<StockVisibilityItem[]>(() => {
    const since = new Date()
    since.setDate(since.getDate() - days)
    const sinceStr = since.toISOString().slice(0, 10)

    // Consumo real (fechamentos diários) + desperdício por item
    const consumedByItem = new Map<string, number>()
    consumptions
      .filter((c) => (c.date || '') >= sinceStr)
      .forEach((c) => {
        let arr: any[] = []
        try {
          arr = typeof c.items === 'string' ? JSON.parse(c.items as any) : c.items || []
        } catch {
          arr = []
        }
        arr.forEach((it) => {
          if (!it?.inventory_id) return
          const qty = Number(it.real_quantity ?? it.theoretical_quantity ?? 0)
          consumedByItem.set(it.inventory_id, (consumedByItem.get(it.inventory_id) || 0) + qty)
        })
      })
    wastes.forEach((w) => {
      consumedByItem.set(w.inventory_id, (consumedByItem.get(w.inventory_id) || 0) + w.quantity)
    })

    return inventory
      .map((inv) => {
        const realStock = Number(inv.quantity) || 0
        const totalConsumed = consumedByItem.get(inv.id) || 0
        const theoreticalStock = realStock + totalConsumed
        const avgDaily = totalConsumed / days
        const minStock = Number(inv.min_stock) || 0
        const leadTime = 2
        const target = Math.max(minStock, avgDaily * (leadTime + 7))
        const suggestedReorder = Math.max(0, Math.ceil((target - realStock) * 100) / 100)
        const coverageDays = avgDaily > 0 ? Math.floor((realStock / avgDaily) * 10) / 10 : null
        return {
          id: inv.id,
          name: inv.name,
          unit: inv.unit || 'un',
          category: inv.category || 'Geral',
          realStock,
          theoreticalStock,
          suggestedReorder,
          unitCost: Number(inv.unit_cost) || 0,
          minStock,
          coverageDays,
          supplierName: (inv as any).expand?.supplier_id?.name,
          supplierId: (inv as any).supplier_id,
        }
      })
      .sort((a, b) => {
        const ca = a.coverageDays ?? Infinity
        const cb = b.coverageDays ?? Infinity
        if (ca !== cb) return ca - cb
        return b.suggestedReorder - a.suggestedReorder
      })
      .slice(0, 12)
  }, [inventory, consumptions, wastes, days])

  const reorderItems = useMemo(() => items.filter((i) => i.suggestedReorder > 0), [items])

  const handleCreateOrder = async (item: StockVisibilityItem) => {
    if (!item.supplierId) {
      toast({
        title: 'Fornecedor não vinculado',
        description: 'Vincule um fornecedor a este insumo no estoque para gerar o pedido.',
        variant: 'destructive',
      })
      return
    }
    try {
      setCreatingOrder(item.id)
      await createPurchaseOrdersFromSuggestions([
        {
          id: item.id,
          restaurantId: user!.id,
          restaurantName: '',
          restaurantEmail: '',
          restaurantPhone: '',
          itemName: item.name,
          category: item.category,
          currentQuantity: item.realStock,
          minStock: item.minStock,
          unit: item.unit,
          unitCost: item.unitCost,
          urgency: 'warning',
          supplierName: item.supplierName || 'Fornecedor',
          supplierId: item.supplierId,
          suggestedQuantity: item.suggestedReorder,
        },
      ])
      toast({
        title: 'Pedido de compra gerado!',
        description: `${item.suggestedReorder} ${item.unit} de ${item.name} enviado ao fornecedor ${item.supplierName}.`,
      })
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao gerar pedido',
        description: err?.message || 'Não foi possível criar o pedido de compra.',
        variant: 'destructive',
      })
    } finally {
      setCreatingOrder(null)
    }
  }

  if (loading) {
    return (
      <Card className="rounded-2xl border-border/60 shadow-sm">
        <CardContent className="flex h-40 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="rounded-2xl border-border/60 shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
        <div>
          <CardTitle className="text-lg font-bold flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-emerald-600" />
            Estoque Teórico vs Real vs Recompra Sugerida
          </CardTitle>
          <CardDescription className="text-xs">
            Comparação do estoque atual (após baixas automáticas) com o consumo real dos últimos{' '}
            {days} dias e a quantidade sugerida para recompra.
          </CardDescription>
        </div>
        <Button
          size="icon"
          variant="ghost"
          onClick={loadData}
          className="h-8 w-8 shrink-0"
          aria-label="Atualizar painel de estoque"
        >
          <RefreshCw className="h-4 w-4 text-muted-foreground" />
        </Button>
      </CardHeader>
      <CardContent className="pt-0">
        {items.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Cadastre insumos no estoque e registre o fechamento de consumo diário para acompanhar a
            evolução teórico vs real.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Insumo</th>
                  <th className="py-2 px-2 font-semibold text-right">Teórico</th>
                  <th className="py-2 px-2 font-semibold text-right">Real</th>
                  <th className="py-2 px-2 font-semibold text-right">Divergência</th>
                  <th className="py-2 px-2 font-semibold text-right">Consumo/dia</th>
                  <th className="py-2 px-2 font-semibold text-right">Cobertura</th>
                  <th className="py-2 px-2 font-semibold text-right">Recompra sugerida</th>
                  <th className="py-2 pl-2" aria-label="Ações" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {items.map((it) => {
                  const divergence = it.theoreticalStock - it.realStock
                  const hasDivergence = divergence > 0.005
                  return (
                    <tr key={it.id} className="hover:bg-muted/40 transition-colors">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="h-7 w-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                            <Package className="h-3.5 w-3.5" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{it.name}</p>
                            <p className="text-[10px] text-muted-foreground">{it.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {it.theoreticalStock.toFixed(2)} {it.unit}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-bold">
                        {it.realStock.toFixed(2)} {it.unit}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {hasDivergence ? (
                          <span className="text-amber-600 dark:text-amber-400 font-bold">
                            -{divergence.toFixed(2)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs text-muted-foreground">
                        {it.coverageDays != null
                          ? ((it.theoreticalStock - it.realStock) / days).toFixed(2)
                          : '0'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-xs">
                        {it.coverageDays != null ? `${it.coverageDays} d` : '—'}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono">
                        {it.suggestedReorder > 0 ? (
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {it.suggestedReorder} {it.unit}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-xs">suficiente</span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        {it.suggestedReorder > 0 && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-[11px] gap-1 px-2"
                            onClick={() => handleCreateOrder(it)}
                            disabled={creatingOrder === it.id}
                          >
                            {creatingOrder === it.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <ShoppingCart className="h-3 w-3" />
                            )}
                            Pedir
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {reorderItems.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
            <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-none text-[10px] font-bold gap-1">
              <AlertTriangle className="h-3 w-3" />
              {reorderItems.length} item(ns) para recompra
            </Badge>
            <span className="text-xs text-muted-foreground">
              Pedidos gerados aparecem em{' '}
              <Link
                to="/compras"
                className="text-emerald-600 font-bold underline-offset-2 hover:underline"
              >
                Compras
              </Link>{' '}
              para acompanhar com o fornecedor.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
