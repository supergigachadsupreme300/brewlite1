import type { CartItem } from '../types'

// Pure cart rules (no React, no store) so they can be unit tested without a browser.

type LineSource = {
  productId: string
  size?: string
  toppings?: string[]
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/** Toppings are a set: trim, drop blanks and duplicates, sort. ['cream', 'pearl'] equals ['pearl', 'cream']. */
export function normalizeToppings(toppings?: string[]): string[] {
  if (!Array.isArray(toppings)) return []

  const cleaned = toppings
    .filter((topping): topping is string => typeof topping === 'string')
    .map((topping) => topping.trim())
    .filter((topping) => topping !== '')

  return Array.from(new Set(cleaned)).sort()
}

/**
 * Identity of a cart line: product + size + set of toppings (ADR 006).
 * A line without any option keeps the plain productId.
 */
export function getCartLineId(line: LineSource): string {
  const size = typeof line.size === 'string' ? line.size.trim() : ''
  const toppings = normalizeToppings(line.toppings)

  if (size === '' && toppings.length === 0) return line.productId

  return `${line.productId}|${size}|${toppings.join(',')}`
}

export function findLine(items: CartItem[], lineId: string): CartItem | undefined {
  return items.find((item) => getCartLineId(item) === lineId)
}

/** Replaces the line with the same id, or appends it. Other lines are never touched. */
export function upsertLine(items: CartItem[], line: CartItem): CartItem[] {
  const lineId = getCartLineId(line)
  const exists = items.some((item) => getCartLineId(item) === lineId)

  return exists
    ? items.map((item) => (getCartLineId(item) === lineId ? line : item))
    : [...items, line]
}

export function setLineQuantity(
  items: CartItem[],
  lineId: string,
  quantity: number,
): CartItem[] {
  return items.map((item) =>
    getCartLineId(item) === lineId ? { ...item, quantity } : item,
  )
}

export function removeLine(items: CartItem[], lineId: string): CartItem[] {
  return items.filter((item) => getCartLineId(item) !== lineId)
}

export function getLineTotal(item: Pick<CartItem, 'unitPrice' | 'quantity'>): number {
  return roundMoney(item.unitPrice * item.quantity)
}

export function getTotalItems(items: CartItem[]): number {
  return items.reduce((total, item) => total + item.quantity, 0)
}

export function getTotalPrice(items: CartItem[]): number {
  return roundMoney(items.reduce((total, item) => total + getLineTotal(item), 0))
}

/** localStorage may hold stale or hand-edited data, so rebuild only well-formed lines. */
export function sanitizeCartItems(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return []

  const result: CartItem[] = []
  const seen = new Set<string>()

  for (const entry of raw) {
    if (typeof entry !== 'object' || entry === null) continue
    const row = entry as Record<string, unknown>

    if (typeof row.productId !== 'string' || row.productId.trim() === '') continue
    if (typeof row.name !== 'string' || row.name.trim() === '') continue
    if (typeof row.unitPrice !== 'number' || !Number.isFinite(row.unitPrice) || row.unitPrice < 0) continue
    if (typeof row.stock !== 'number' || !Number.isSafeInteger(row.stock) || row.stock < 0) continue
    if (typeof row.quantity !== 'number' || !Number.isSafeInteger(row.quantity) || row.quantity < 1) continue

    const size = typeof row.size === 'string' && row.size.trim() !== '' ? row.size.trim() : undefined
    const toppings = normalizeToppings(Array.isArray(row.toppings) ? (row.toppings as string[]) : undefined)

    const line: CartItem = {
      productId: row.productId,
      name: row.name,
      unitPrice: row.unitPrice,
      stock: row.stock,
      quantity: row.quantity,
      imageUrl: typeof row.imageUrl === 'string' ? row.imageUrl : null,
      size,
      toppings,
    }

    const lineId = getCartLineId(line)
    if (seen.has(lineId)) continue
    seen.add(lineId)
    result.push(line)
  }

  return result
}
