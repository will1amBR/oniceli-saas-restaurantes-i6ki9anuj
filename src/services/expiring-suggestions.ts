import type { InventoryItem } from './inventory'
import type { MenuItem } from './menu-items'

export interface ChefSuggestion {
  menuItem: MenuItem
  ingredientName: string
  inventoryId: string
  daysUntilExpiry: number
  expiryDate: string
  /** Texto do motivo, ex.: "Tomate vence em 2 dias" */
  reason: string
}

/** Janela (dias) para considerar um ingrediente "perto de vencer". */
export const EXPIRY_WARNING_DAYS = 7

function parseIngredients(raw: string | unknown[] | null | undefined): Array<{
  inventory_id?: string
  name?: string
  quantity?: number
}> {
  if (Array.isArray(raw)) return raw as Array<{ inventory_id?: string; name?: string }>
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw || '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

function daysUntil(dateStr: string): number {
  if (!dateStr) return Number.POSITIVE_INFINITY
  const expiry = new Date(dateStr)
  if (isNaN(expiry.getTime())) return Number.POSITIVE_INFINITY
  const now = new Date()
  const startOfExpiry = new Date(expiry.getFullYear(), expiry.getMonth(), expiry.getDate())
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((startOfExpiry.getTime() - startOfToday.getTime()) / 86400000)
}

function reasonText(name: string, days: number): string {
  if (days < 0) return `${name} venceu há ${Math.abs(days)} dia(s)`
  if (days === 0) return `${name} vence HOJE`
  if (days === 1) return `${name} vence amanhã`
  return `${name} vence em ${days} dias`
}

/**
 * "Sugestão do chef" para o garçom: cruza as fichas técnicas (ingredients JSON
 * de menu_items) com o campo expiry_date do inventory e retorna pratos cujo
 * ingrediente está perto de vencer — priorizando o mais urgente primeiro.
 */
export function computeChefSuggestions(
  menuItems: MenuItem[],
  inventory: InventoryItem[],
  warningDays: number = EXPIRY_WARNING_DAYS,
): ChefSuggestion[] {
  const invById = new Map<string, InventoryItem>()
  inventory.forEach((i) => invById.set(i.id, i))

  const suggestions: ChefSuggestion[] = []
  for (const menuItem of menuItems) {
    if (menuItem.active === false) continue
    let best: ChefSuggestion | null = null
    for (const ing of parseIngredients(menuItem.ingredients)) {
      const inv = ing.inventory_id ? invById.get(ing.inventory_id) : undefined
      if (!inv || !inv.expiry_date) continue
      if ((Number(inv.quantity) || 0) <= 0) continue // já acabou: nada a salvar
      const days = daysUntil(inv.expiry_date)
      if (days > warningDays) continue
      if (best && best.daysUntilExpiry <= days) continue
      best = {
        menuItem,
        ingredientName: inv.name || ing.name || 'Ingrediente',
        inventoryId: inv.id,
        daysUntilExpiry: days,
        expiryDate: inv.expiry_date,
        reason: reasonText(inv.name || ing.name || 'Ingrediente', days),
      }
    }
    if (best) suggestions.push(best)
  }

  return suggestions.sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry)
}
