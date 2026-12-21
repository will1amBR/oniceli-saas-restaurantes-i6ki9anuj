import pb from '@/lib/pocketbase/client'

export interface BpoClient {
  id: string
  bpo_user_id: string
  restaurant_id: string
  plan_name: string
  monthly_fee: number
  commission_rate: number
  status: 'active' | 'trial' | 'paused' | 'cancelled'
  contact_person: string
  contact_phone: string
  contact_email: string
  auto_reorder_alert: boolean
  whatsapp_notifications: boolean
  email_notifications: boolean
  notes: string
  created: string
  updated: string
  expand?: {
    restaurant_id?: {
      id: string
      name: string
      email: string
      phone?: string
    }
    bpo_user_id?: {
      id: string
      name: string
      email: string
    }
  }
}

export interface BpoReorderAlertItem {
  id: string
  restaurantId: string
  restaurantName: string
  restaurantEmail: string
  restaurantPhone: string
  itemName: string
  category: string
  currentQuantity: number
  minStock: number
  unit: string
  unitCost: number
  urgency: 'critical' | 'warning' | 'normal'
  supplierName?: string
  supplierId?: string
  leadTime?: number
  avgDailyConsumption?: number
  suggestedQuantity?: number
  coverageDays?: number
  lastDepletion?: string
}

export interface ReorderSuggestionInput {
  currentQuantity: number
  minStock: number
  avgDailyConsumption: number
  leadTimeDays: number
  daysCover?: number
}

/**
 * Quantidade sugerida de recompra a partir da média diária REAL de consumo
 * (daily_consumptions + waste_logs) e do lead time do fornecedor.
 */
export function computeReorderSuggestion(input: ReorderSuggestionInput): {
  avgDailyConsumption: number
  suggestedQuantity: number
  coverageDays: number
} {
  const daysCover = input.daysCover ?? 7
  const avg = Math.max(0, Number(input.avgDailyConsumption) || 0)
  const leadTime = Math.max(1, Number(input.leadTimeDays) || 2)
  const target = Math.max(Number(input.minStock) || 0, avg * (leadTime + daysCover))
  const suggestedQuantity = Math.max(
    0,
    Math.ceil((target - (Number(input.currentQuantity) || 0)) * 100) / 100,
  )
  const coverageDays =
    avg > 0 ? Math.floor(((Number(input.currentQuantity) || 0) / avg) * 10) / 10 : Infinity
  return { avgDailyConsumption: avg, suggestedQuantity, coverageDays }
}

/**
 * Média diária real de consumo (últimos `days` dias) por inventory_id,
 * somando fechamentos diários (daily_consumptions) e desperdícios (waste_logs).
 */
export async function getRealDailyConsumptionByItem(
  restaurantIds: string[],
  days = 14,
): Promise<Map<string, number>> {
  const perItem = new Map<string, number>()
  if (restaurantIds.length === 0) return perItem

  const since = new Date()
  since.setDate(since.getDate() - days)
  const sinceStr = since.toISOString().slice(0, 10)
  const idFilter = restaurantIds.map((id) => `restaurant_id = "${id}"`).join(' || ')

  try {
    const dcs = await pb.collection('daily_consumptions').getFullList({
      filter: `${idFilter} && date >= "${sinceStr}"`,
    })
    dcs.forEach((rec: any) => {
      let items: any[] = []
      try {
        items = typeof rec.items === 'string' ? JSON.parse(rec.items) : rec.items || []
      } catch {
        items = []
      }
      items.forEach((it) => {
        if (!it?.inventory_id) return
        const qty = Number(it.real_quantity ?? it.theoretical_quantity ?? 0)
        perItem.set(it.inventory_id, (perItem.get(it.inventory_id) || 0) + qty)
      })
    })
  } catch {
    /* sem fechamentos: segue com waste_logs */
  }

  const wasteFilters = [
    restaurantIds.map((id) => `restaurant_id = "${id}"`).join(' || '),
    restaurantIds.map((id) => `user_id = "${id}"`).join(' || '),
  ]
  for (const wf of wasteFilters) {
    try {
      const wls = await pb.collection('waste_logs').getFullList({
        filter: `${wf} && created >= "${sinceStr}"`,
      })
      wls.forEach((w: any) => {
        if (!w?.inventory_id) return
        const qty = Number(w.quantity ?? w.qty ?? 0)
        perItem.set(w.inventory_id, (perItem.get(w.inventory_id) || 0) + qty)
      })
      break
    } catch {
      /* tenta o próximo filtro */
    }
  }

  perItem.forEach((total, key) => perItem.set(key, total / days))
  return perItem
}

export interface BpoMetricsSummary {
  totalClients: number
  activeClients: number
  totalMrr: number
  totalCommission: number
  criticalStockAlerts: number
  reordersTriggeredCount: number
}

export async function getBpoClients(bpoUserId: string): Promise<BpoClient[]> {
  try {
    return await pb.collection('bpo_clients').getFullList<BpoClient>({
      filter: `bpo_user_id = "${bpoUserId}"`,
      sort: '-created',
      expand: 'restaurant_id',
    })
  } catch {
    return []
  }
}

export async function getAllBpoClients(): Promise<BpoClient[]> {
  try {
    return await pb.collection('bpo_clients').getFullList<BpoClient>({
      sort: '-created',
      expand: 'restaurant_id,bpo_user_id',
    })
  } catch {
    return []
  }
}

export async function createBpoClient(data: Partial<BpoClient>): Promise<BpoClient> {
  // Se informou restaurant_id, vincula bpo_partner_id no usuário do restaurante
  if (data.restaurant_id && data.bpo_user_id) {
    try {
      await pb.collection('users').update(data.restaurant_id, {
        bpo_partner_id: data.bpo_user_id,
        phone: data.contact_phone || undefined,
      })
    } catch {
      /* ignore */
    }
  }
  return await pb.collection('bpo_clients').create<BpoClient>(data)
}

export async function updateBpoClient(id: string, data: Partial<BpoClient>): Promise<BpoClient> {
  return await pb.collection('bpo_clients').update<BpoClient>(id, data)
}

export async function deleteBpoClient(id: string): Promise<boolean> {
  try {
    await pb.collection('bpo_clients').delete(id)
    return true
  } catch {
    return false
  }
}

// Analisa o estoque dos restaurantes vinculados ao parceiro BPO para detectar necessidades de recompra
export async function getBpoStockAlerts(bpoUserId: string): Promise<BpoReorderAlertItem[]> {
  const clients = await getBpoClients(bpoUserId)
  if (clients.length === 0) return []

  const restaurantIds = clients.map((c) => c.restaurant_id)
  const clientMap = new Map(clients.map((c) => [c.restaurant_id, c]))

  const alerts: BpoReorderAlertItem[] = []

  try {
    // Buscar itens de estoque pertencentes aos restaurantes da carteira
    const filter = restaurantIds.map((id) => `user_id = "${id}"`).join(' || ')
    const inventoryItems = await pb.collection('inventory').getFullList({
      filter,
      expand: 'supplier_id,user_id',
    })

    const consumptionByItem = await getRealDailyConsumptionByItem(restaurantIds)

    inventoryItems.forEach((item: any) => {
      const currentQty = Number(item.quantity) || 0
      const minStock = Number(item.min_stock) || 0
      const client = clientMap.get(item.user_id)
      const restaurantName =
        client?.expand?.restaurant_id?.name || item.expand?.user_id?.name || 'Restaurante'
      const supplierName = item.expand?.supplier_id?.name || 'Fornecedor Padrão'
      const supplierId = item.supplier_id || item.expand?.supplier_id?.id || ''
      const leadTime = item.expand?.supplier_id?.delivery_lead_time || 2

      // Condição de alerta: estoque atual <= minStock ou status critical/warning
      if (currentQty <= minStock || item.status === 'critical' || item.status === 'warning') {
        const isCritical = currentQty <= minStock * 0.7 || item.status === 'critical'
        const suggestion = computeReorderSuggestion({
          currentQuantity: currentQty,
          minStock,
          avgDailyConsumption: consumptionByItem.get(item.id) || 0,
          leadTimeDays: leadTime,
          daysCover: 7,
        })
        alerts.push({
          id: item.id,
          restaurantId: item.user_id,
          restaurantName,
          restaurantEmail: client?.contact_email || item.expand?.user_id?.email || '',
          restaurantPhone: client?.contact_phone || item.expand?.user_id?.phone || '',
          itemName: item.name,
          category: item.category || 'Geral',
          currentQuantity: currentQty,
          minStock,
          unit: item.unit || 'un',
          unitCost: Number(item.unit_cost) || 0,
          urgency: isCritical ? 'critical' : 'warning',
          supplierName,
          supplierId,
          leadTime,
          avgDailyConsumption: suggestion.avgDailyConsumption,
          suggestedQuantity: suggestion.suggestedQuantity,
          coverageDays: suggestion.coverageDays,
          lastDepletion: item.updated,
        })
      }
    })

    // Ordena: sem cobertura primeiro, depois maior quantidade sugerida
    alerts.sort((a, b) => (a.coverageDays ?? Infinity) - (b.coverageDays ?? Infinity))
  } catch {
    /* fallback se houver erro */
  }

  return alerts
}

// Disparo multicanal de notificação de recompra para o parceiro BPO
export async function triggerBpoReorderAlert(params: {
  restaurantId: string
  itemId?: string
  channel: 'internal' | 'email' | 'whatsapp' | 'all'
  notes?: string
}): Promise<{
  success: boolean
  channels: any
  summary?: any
}> {
  try {
    const res = await pb.send('/backend/v1/bpo/reorder-alert', {
      method: 'POST',
      body: {
        restaurant_id: params.restaurantId,
        item_id: params.itemId,
        channel: params.channel,
        notes: params.notes,
      },
    })
    return res
  } catch {
    // Fallback in-app se o hook falhar
    const fallbackNotif = await pb.collection('notifications').create({
      type: 'bpo_reorder_alert',
      title: '🚨 Alerta de Recompra Manual BPO',
      message: `Recompra solicitada para o restaurante. Canal solicitado: ${params.channel}. ${params.notes || ''}`,
      priority: 'warning',
      channel: params.channel === 'all' ? 'internal' : params.channel,
      read: false,
    })
    return {
      success: true,
      channels: {
        in_app: 'delivered',
        email: 'fallback',
        whatsapp: { status: 'fallback', target_phone: '', suggested_text: '' },
      },
      summary: { notification_id: fallbackNotif.id },
    }
  }
}

export interface CreatedPurchaseOrder {
  id: string
  supplierId: string
  supplierName: string
  total: number
  itemCount: number
}

/**
 * Gera pedidos de compra reais (collection orders) a partir das sugestões de recompra,
 * agrupando os itens por fornecedor.
 */
export async function createPurchaseOrdersFromSuggestions(
  alerts: BpoReorderAlertItem[],
): Promise<CreatedPurchaseOrder[]> {
  const bySupplier = new Map<
    string,
    {
      supplierName: string
      restaurantId: string
      items: { name: string; quantity: number; unit: string; price: number }[]
      total: number
    }
  >()

  for (const alt of alerts) {
    if (!alt.supplierId) continue
    const qty =
      alt.suggestedQuantity && alt.suggestedQuantity > 0
        ? alt.suggestedQuantity
        : Math.max(alt.minStock - alt.currentQuantity, 1)
    if (qty <= 0) continue
    const price = Math.round(qty * (alt.unitCost || 0) * 100) / 100
    const key = alt.supplierId
    const group = bySupplier.get(key) || {
      supplierName: alt.supplierName || 'Fornecedor',
      restaurantId: alt.restaurantId,
      items: [],
      total: 0,
    }
    group.items.push({ name: alt.itemName, quantity: qty, unit: alt.unit, price })
    group.total += price
    bySupplier.set(key, group)
  }

  const created: CreatedPurchaseOrder[] = []
  for (const [supplierId, group] of bySupplier) {
    if (group.items.length === 0) continue
    const order = await pb.collection('orders').create({
      restaurant_id: group.restaurantId,
      supplier_id: supplierId,
      items: JSON.stringify(group.items),
      total_amount: Math.round(group.total * 100) / 100,
      status: 'pending',
      payment_method: 'a definir',
      payment_terms: 'a definir',
    })
    created.push({
      id: order.id,
      supplierId,
      supplierName: group.supplierName,
      total: Math.round(group.total * 100) / 100,
      itemCount: group.items.length,
    })
  }
  return created
}
