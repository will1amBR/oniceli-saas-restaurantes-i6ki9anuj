import { useState, useEffect, useMemo } from 'react'
import {
  UtensilsCrossed,
  Plus,
  Minus,
  Trash2,
  Send,
  ShoppingBag,
  Wine,
  ChefHat,
  Search,
  CheckCircle2,
  BellRing,
  RotateCcw,
  CalendarClock,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { getMenuItems, type MenuItem } from '@/services/menu-items'
import { createKitchenOrder, getKitchenOrders, type KitchenOrder } from '@/services/kitchen-orders'
import { createBarOrder, getBarOrders, type BarOrder } from '@/services/bar-orders'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { StatusBadge } from '@/components/status-badge'
import { ErrorState } from '@/components/error-state'
import { TableSkeleton } from '@/components/loading-skeletons'
import { InstallPwaBanner } from '@/components/install-pwa-banner'
import { KitchenMetricsBar } from '@/components/kitchen-metrics-bar'
import { useKitchenMetrics } from '@/hooks/use-kitchen-metrics'
import { getInventory, type InventoryItem } from '@/services/inventory'
import { computeChefSuggestions } from '@/services/expiring-suggestions'

export default function WaiterDashboard() {
  const { toast } = useToast()
  const [tableNumber, setTableNumber] = useState('01')
  const [customerName, setCustomerName] = useState('')
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [cart, setCart] = useState<{ item: MenuItem; quantity: number; notes: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [inventory, setInventory] = useState<InventoryItem[]>([])

  // Live orders for calculations and tables
  const [allKitchenOrders, setAllKitchenOrders] = useState<KitchenOrder[]>([])
  const [activeKitchenOrders, setActiveKitchenOrders] = useState<KitchenOrder[]>([])
  const [activeBarOrders, setActiveBarOrders] = useState<BarOrder[]>([])

  const kitchenMetrics = useKitchenMetrics(allKitchenOrders)

  const loadData = async () => {
    try {
      setLoading(true)
      const [items, kOrders, bOrders, inv] = await Promise.all([
        getMenuItems(),
        getKitchenOrders(),
        getBarOrders(),
        getInventory().catch(() => []),
      ])
      setInventory(inv)
      setMenuItems(items.filter((i) => i.active !== false))
      setAllKitchenOrders(kOrders)
      setActiveKitchenOrders(kOrders.filter((o) => o.status !== 'delivered'))
      setActiveBarOrders(bOrders.filter((o) => o.status !== 'delivered'))
    } catch {
      /* ignore */
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useRealtime('menu_items', () => loadData())
  useRealtime('kitchen_orders', () => loadData())
  useRealtime('bar_orders', () => loadData())
  useRealtime('inventory', () =>
    getInventory()
      .then(setInventory)
      .catch(() => {}),
  )

  // "Sugestão do chef": pratos com ingrediente perto do vencimento (inventory.expiry_date)
  const chefSuggestions = useMemo(
    () => computeChefSuggestions(menuItems, inventory),
    [menuItems, inventory],
  )

  const isBeverage = (item: MenuItem) => {
    const cat = (item.category || '').toLowerCase()
    const name = item.name.toLowerCase()
    return (
      cat.includes('suco') ||
      cat.includes('smoothie') ||
      cat.includes('bebida') ||
      cat.includes('drink') ||
      cat.includes('bar') ||
      cat.includes('café') ||
      name.includes('suco') ||
      name.includes('smoothie') ||
      name.includes('café') ||
      name.includes('drink')
    )
  }

  const addToCart = (item: MenuItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.item.id === item.id)
      if (idx > -1) {
        const next = [...prev]
        next[idx].quantity += 1
        return next
      }
      return [...prev, { item, quantity: 1, notes: '' }]
    })
    toast({
      title: 'Item adicionado',
      description: `${item.name} incluído na mesa ${tableNumber}`,
      duration: 1500,
    })
  }

  const updateCartQty = (id: string, delta: number) => {
    setCart(
      (prev) =>
        prev
          .map((e) => {
            if (e.item.id === id) {
              const nextQty = e.quantity + delta
              return nextQty > 0 ? { ...e, quantity: nextQty } : null
            }
            return e
          })
          .filter(Boolean) as any,
    )
  }

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((e) => e.item.id !== id))
  }

  const handleSendOrder = async () => {
    if (!tableNumber.trim()) {
      toast({
        title: 'Mesa obrigatória',
        description: 'Informe o número da mesa.',
        variant: 'destructive',
      })
      return
    }

    if (cart.length === 0) {
      toast({
        title: 'Comanda vazia',
        description: 'Selecione pratos ou bebidas para lançar o pedido.',
        variant: 'destructive',
      })
      return
    }

    setSubmitting(true)
    try {
      const kItems = cart.filter((c) => !isBeverage(c.item))
      const bItems = cart.filter((c) => isBeverage(c.item))

      if (kItems.length > 0) {
        const payload = kItems.map((k) => ({
          menu_item_id: k.item.id,
          name: k.item.name,
          price: k.item.price || 0,
          quantity: k.quantity,
          notes: k.notes,
        }))
        const total = kItems.reduce((acc, k) => acc + (k.item.price || 0) * k.quantity, 0)
        await createKitchenOrder({
          table_number: tableNumber.trim(),
          customer_name: customerName.trim() || undefined,
          items: JSON.stringify(payload),
          status: 'pending',
          total_amount: total,
          stock_deducted: false,
        })
      }

      if (bItems.length > 0) {
        const payload = bItems.map((b) => ({
          menu_item_id: b.item.id,
          name: b.item.name,
          price: b.item.price || 0,
          quantity: b.quantity,
          notes: b.notes,
        }))
        const total = bItems.reduce((acc, b) => acc + (b.item.price || 0) * b.quantity, 0)
        await createBarOrder({
          table_number: tableNumber.trim(),
          customer_name: customerName.trim() || undefined,
          items: JSON.stringify(payload),
          status: 'pending',
          total_amount: total,
          stock_deducted: false,
        })
      }

      toast({
        title: 'Pedido lançado!',
        description: `Mesa ${tableNumber} enviada para os displays com sucesso.`,
        className: 'bg-emerald-600 text-white font-bold',
      })
      setCart([])
      setCustomerName('')
    } catch (err) {
      toast({
        title: 'Erro ao lançar pedido',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const filteredItems = menuItems.filter((i) => {
    const matchCat = categoryFilter === 'all' || i.category === categoryFilter
    const matchSearch =
      !searchQuery ||
      i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (i.category && i.category.toLowerCase().includes(searchQuery.toLowerCase()))
    return matchCat && matchSearch
  })

  const cartTotal = cart.reduce((acc, curr) => acc + (curr.item.price || 0) * curr.quantity, 0)
  const cartCount = cart.reduce((acc, curr) => acc + curr.quantity, 0)

  // Mesas com itens PRONTOS para retirada (chamada imediata para o garçom)
  const readyKitchenOrders = activeKitchenOrders.filter((o) => o.status === 'ready')
  const readyBarOrders = activeBarOrders.filter((o) => o.status === 'ready')
  const readyOrdersCount = readyKitchenOrders.length + readyBarOrders.length

  // Mesas com pedidos ativos no momento
  const activeTablesSet = new Set<string>()
  activeKitchenOrders.forEach((o) => {
    if (o.table_number) activeTablesSet.add(o.table_number.trim())
  })
  activeBarOrders.forEach((o) => {
    if (o.table_number) activeTablesSet.add(o.table_number.trim())
  })

  // Quick Tables selector list
  const defaultQuickTables = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', 'Balcão']
  const allQuickTables = Array.from(
    new Set([...defaultQuickTables, ...Array.from(activeTablesSet)]),
  )

  return (
    <div className="space-y-6 pb-28">
      {/* Alerta de Pratos/Bebidas PRONTOS para retirada imediata */}
      {readyOrdersCount > 0 && (
        <div className="bg-emerald-600 text-white p-3.5 sm:p-4 rounded-2xl shadow-lg border border-emerald-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <BellRing className="h-6 w-6 text-white" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base leading-tight">
                {readyOrdersCount} Pedido(s) PRONTO(S) para Retirada no Pass!
              </h3>
              <p className="text-xs text-emerald-100 mt-0.5">
                Prontos para servir:{' '}
                {Array.from(
                  new Set(
                    [...readyKitchenOrders, ...readyBarOrders].map(
                      (o) => `Mesa ${o.table_number || '01'}`,
                    ),
                  ),
                ).join(' · ')}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {readyKitchenOrders.map((k) => (
              <Button
                key={k.id}
                size="sm"
                onClick={() => setTableNumber(k.table_number || '01')}
                className="bg-white text-emerald-900 hover:bg-emerald-50 font-black text-xs h-9 rounded-xl shadow-xs"
              >
                Mesa {k.table_number || '01'} (Cozinha)
              </Button>
            ))}
            {readyBarOrders.map((b) => (
              <Button
                key={b.id}
                size="sm"
                onClick={() => setTableNumber(b.table_number || '01')}
                className="bg-white text-indigo-900 hover:bg-indigo-50 font-black text-xs h-9 rounded-xl shadow-xs"
              >
                Mesa {b.table_number || '01'} (Bar)
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-card p-4 sm:p-5 rounded-2xl border border-border/60 shadow-sm">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2">
            Comanda do Garçom
            <Badge className="bg-purple-600 text-white text-[10px] font-bold">Touch Rápido</Badge>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Lançamento em 1 toque: selecione a mesa e clique no prato para adicionar.
          </p>
        </div>

        {/* Quick Table Selector Chips com indicação visual de mesas ativas */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 no-scrollbar">
          <span className="text-xs font-bold text-muted-foreground mr-1 shrink-0">Mesa:</span>
          {allQuickTables.map((t) => {
            const isSelected = tableNumber === t
            const hasActiveOrder = activeTablesSet.has(t)
            const hasReady = [...readyKitchenOrders, ...readyBarOrders].some(
              (o) => (o.table_number || '').trim() === t,
            )

            return (
              <button
                key={t}
                onClick={() => setTableNumber(t)}
                className={`relative min-w-[48px] h-12 px-3 rounded-xl text-xs font-black transition-all shrink-0 ${
                  isSelected
                    ? 'bg-purple-600 text-white shadow-md scale-105 ring-2 ring-purple-400'
                    : hasReady
                      ? 'bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 border-2 border-emerald-500 animate-pulse'
                      : hasActiveOrder
                        ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/50'
                        : 'bg-muted hover:bg-muted/80 text-foreground border'
                }`}
              >
                {t}
                {hasReady && (
                  <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-background" />
                )}
                {!hasReady && hasActiveOrder && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-amber-500" />
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Real-time Kitchen Status Panel for Waiters (Tempo médio + Fila + Semáforo) */}
      <KitchenMetricsBar metrics={kitchenMetrics} compact={true} />

      {/* Banner PWA "Instalar app" (Android prompt nativo / iOS instruções) */}
      <InstallPwaBanner />

      {/* Sugestão do chef: pratos com ingrediente perto de vencer */}
      {chefSuggestions.length > 0 && (
        <div
          className="bg-amber-50 dark:bg-amber-950/30 border-2 border-amber-400/60 rounded-2xl p-3.5 shadow-2xs"
          role="region"
          aria-label="Sugestão do chef: pratos com ingrediente próximo do vencimento"
        >
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
              <ChefHat className="h-4 w-4" />
              Sugestão do chef — venda antes que estrague
            </h4>
            <span className="text-[11px] text-amber-700/80 dark:text-amber-400/80 font-medium hidden sm:block">
              Ingrediente perto do vencimento
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {chefSuggestions.map((s) => {
              const inCart = cart.find((c) => c.item.id === s.menuItem.id)
              const urgent = s.daysUntilExpiry <= 1
              return (
                <div
                  key={s.menuItem.id}
                  className={`shrink-0 w-[240px] p-3 rounded-xl border-2 bg-card flex flex-col gap-1.5 ${
                    urgent ? 'border-rose-400' : 'border-amber-400/70'
                  }`}
                >
                  <p className="font-black text-sm leading-tight truncate">{s.menuItem.name}</p>
                  <p
                    className={`text-[11px] font-bold flex items-center gap-1 ${
                      urgent
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    {s.reason}
                  </p>
                  <p className="font-mono font-black text-sm text-purple-700 dark:text-purple-300">
                    R$ {(s.menuItem.price || 0).toFixed(2).replace('.', ',')}
                  </p>
                  <Button
                    size="sm"
                    className="h-9 rounded-xl text-xs font-black gap-1.5 bg-amber-600 hover:bg-amber-700 text-white w-full active:scale-95"
                    onClick={() => addToCart(s.menuItem)}
                    aria-label={`Adicionar ${s.menuItem.name} à comanda da mesa ${tableNumber}`}
                  >
                    <Plus className="h-4 w-4" />
                    {inCart ? `Na comanda (${inCart.quantity}x) +1` : 'Adicionar à comanda'}
                  </Button>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Live Table Orders Tracker Alert for Waiter */}
      {activeKitchenOrders.length > 0 && (
        <div className="bg-card border rounded-2xl p-3.5 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <ChefHat className="h-4 w-4 text-amber-600" />
              Pratos em Andamento no Salão ({activeKitchenOrders.length})
            </h4>
            <span className="text-[11px] text-muted-foreground font-medium">
              Atualizado em tempo real
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {activeKitchenOrders.slice(0, 10).map((k) => {
              const mins = k.created
                ? Math.max(0, Math.floor((Date.now() - new Date(k.created).getTime()) / 60000))
                : 0
              const isReady = k.status === 'ready'
              const isUrgent = mins >= 20 && !isReady

              return (
                <button
                  key={k.id}
                  onClick={() => setTableNumber(k.table_number || '01')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs shrink-0 cursor-pointer transition-all hover:scale-102 ${
                    isReady
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-black animate-pulse shadow-xs'
                      : isUrgent
                        ? 'bg-rose-500/10 border-rose-500/40 text-rose-800 dark:text-rose-300'
                        : 'bg-muted/40 border-border text-foreground'
                  }`}
                >
                  <span className="font-extrabold">Mesa {k.table_number || '01'}</span>
                  <StatusBadge
                    status={k.status}
                    showIcon={false}
                    className="text-[10px] py-0 px-1.5"
                  />
                  <span className="font-mono text-[11px] text-muted-foreground">{mins} min</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left column: Menu picker (8 cols) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          <Card className="rounded-2xl border-border/60 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
                <CardTitle className="text-lg font-bold flex items-center gap-2">
                  <UtensilsCrossed className="h-5 w-5 text-purple-600" />
                  Itens do Cardápio
                </CardTitle>

                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Filtrar prato ou bebida..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-10 text-xs rounded-xl"
                  />
                </div>
              </div>

              {/* Horizontal Category filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-2 pb-1 no-scrollbar">
                <button
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap min-h-[36px] ${
                    categoryFilter === 'all'
                      ? 'bg-purple-600 text-white'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Todos
                </button>
                {Array.from(new Set(menuItems.map((i) => i.category).filter(Boolean))).map(
                  (cat) => (
                    <button
                      key={cat}
                      onClick={() => setCategoryFilter(cat as string)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap min-h-[36px] ${
                        categoryFilter === cat
                          ? 'bg-purple-600 text-white'
                          : 'bg-muted text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {cat}
                    </button>
                  ),
                )}
              </div>
            </CardHeader>

            <CardContent className="pt-0">
              {loading ? (
                <TableSkeleton rows={4} cols={3} />
              ) : filteredItems.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-xs">
                  Nenhum item encontrado nesta categoria.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
                  {filteredItems.map((item) => {
                    const isDrink = isBeverage(item)
                    const inCart = cart.find((c) => c.item.id === item.id)

                    return (
                      <div
                        key={item.id}
                        onClick={() => addToCart(item)}
                        className={`p-3.5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between select-none active:scale-[0.97] min-h-[110px] ${
                          inCart
                            ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-950/30 shadow-md ring-2 ring-purple-400/30'
                            : 'border-border/80 hover:border-purple-400 bg-card hover:shadow-xs'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Badge
                                variant="outline"
                                className={`text-[9px] px-1.5 py-0 font-bold ${
                                  isDrink
                                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {isDrink ? 'BAR' : 'COZINHA'}
                              </Badge>
                              <span className="font-black text-sm sm:text-base leading-tight truncate">
                                {item.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-muted-foreground line-clamp-1 mt-1 font-medium">
                              {item.category || 'Geral'}
                            </p>
                          </div>

                          {inCart && (
                            <span className="h-7 w-7 rounded-full bg-purple-600 text-white font-mono font-black text-xs flex items-center justify-center shrink-0 shadow-xs">
                              {inCart.quantity}x
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/50">
                          <span className="font-mono font-black text-sm sm:text-base text-purple-700 dark:text-purple-300">
                            R$ {(item.price || 0).toFixed(2).replace('.', ',')}
                          </span>

                          <Button
                            size="sm"
                            className="h-9 px-3 rounded-xl text-xs font-black gap-1.5 bg-purple-600 hover:bg-purple-700 text-white min-h-[38px] shadow-xs active:scale-95"
                            onClick={(e) => {
                              e.stopPropagation()
                              addToCart(item)
                            }}
                          >
                            <Plus className="h-4 w-4" />
                            {inCart ? '+1 Outro' : 'Adicionar'}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column: Current Active Tray (5 cols) */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          <Card className="rounded-2xl border-2 border-purple-500/50 shadow-md bg-card flex flex-col">
            <CardHeader className="pb-3 border-b bg-purple-50/30 dark:bg-purple-950/20">
              <div className="flex justify-between items-center">
                <CardTitle className="text-base font-black flex items-center gap-2">
                  <ShoppingBag className="h-5 w-5 text-purple-600" />
                  Comanda: Mesa {tableNumber}
                </CardTitle>
                <Badge variant="outline" className="text-xs font-mono font-bold bg-background">
                  {cartCount} {cartCount === 1 ? 'item' : 'itens'}
                </Badge>
              </div>

              {/* Customer Name Input */}
              <div className="pt-2">
                <Input
                  placeholder="Nome do cliente (opcional)..."
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="h-9 text-xs rounded-xl bg-background"
                />
              </div>
            </CardHeader>

            <CardContent className="p-4 flex-1 space-y-3 min-h-[260px] max-h-[380px] overflow-y-auto">
              {cart.length === 0 ? (
                <div className="text-center py-16 text-muted-foreground text-xs space-y-2">
                  <ShoppingBag className="h-8 w-8 text-muted-foreground/50 mx-auto" />
                  <p>Toque nos pratos ou bebidas para montar a comanda.</p>
                </div>
              ) : (
                cart.map((entry) => (
                  <div
                    key={entry.item.id}
                    className="p-3 rounded-xl border bg-muted/20 space-y-2 text-xs"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold truncate text-foreground">{entry.item.name}</p>
                        <p className="font-mono text-muted-foreground">
                          R$ {(entry.item.price || 0).toFixed(2).replace('.', ',')} un
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-8 w-8 rounded-lg min-h-[32px] min-w-[32px]"
                          onClick={() => updateCartQty(entry.item.id, -1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="font-mono font-bold w-6 text-center text-sm">
                          {entry.quantity}
                        </span>
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-8 w-8 rounded-lg min-h-[32px] min-w-[32px]"
                          onClick={() => updateCartQty(entry.item.id, 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-red-500 hover:text-red-700 min-h-[32px] min-w-[32px]"
                          onClick={() => removeCartItem(entry.item.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>

                    <Input
                      placeholder="Obs do item (ex: sem cebola)..."
                      value={entry.notes}
                      onChange={(e) => {
                        const val = e.target.value
                        setCart((prev) =>
                          prev.map((c) => (c.item.id === entry.item.id ? { ...c, notes: val } : c)),
                        )
                      }}
                      className="h-7 text-[11px] rounded-lg bg-background"
                    />
                  </div>
                ))
              )}
            </CardContent>

            {/* Cart Footer Total & Launch Button */}
            <div className="p-4 border-t bg-muted/20 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-muted-foreground uppercase">
                  Total Mesa
                </span>
                <span className="font-mono font-black text-xl text-purple-700 dark:text-purple-400">
                  R$ {cartTotal.toFixed(2).replace('.', ',')}
                </span>
              </div>

              <Button
                onClick={handleSendOrder}
                disabled={submitting || cart.length === 0}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-extrabold h-12 rounded-xl text-sm shadow-md gap-2 min-h-[46px]"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'ENVIANDO...' : 'ENVIAR PARA PREPARO'}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Botão de Envio FIXO na parte inferior da tela (Mobile e Tablet) quando há itens na comanda */}
      {cart.length > 0 && (
        <div className="fixed bottom-4 inset-x-0 z-40 max-w-lg mx-auto px-4 animate-fade-in-up">
          <Button
            onClick={handleSendOrder}
            disabled={submitting}
            className="w-full bg-purple-600 hover:bg-purple-700 text-white font-black h-14 rounded-2xl shadow-2xl flex items-center justify-between px-5 text-base border-2 border-purple-400 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-xl bg-white/20 flex items-center justify-center font-black text-sm">
                {cartCount}
              </span>
              <span>Enviar Mesa {tableNumber}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-base">
                R$ {cartTotal.toFixed(2).replace('.', ',')}
              </span>
              <Send className="h-4 w-4 ml-1" />
            </div>
          </Button>
        </div>
      )}
    </div>
  )
}
