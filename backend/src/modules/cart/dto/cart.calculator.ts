import { SIZE_PRICE_DELTAS, TOPPING_PRICES } from './cart.constants'


export type CartLineInput = {
  productId: string
  quantity: number
  size?: string
  toppings?: string[]
  unitPrice?: number
}

export type CartProductRow = {
  id: string
  name: string
  imageUrl: string | null
  price: number
  stock: number
}

export type CartIssueCode =
  | 'PRODUCT_NOT_FOUND'
  | 'OUT_OF_STOCK'
  | 'INSUFFICIENT_STOCK'
  | 'INVALID_OPTION'
  | 'PRICE_CHANGED'

export type CartIssue = {
  productId: string
  lineId?: string
  code: CartIssueCode
  message: string
  available?: number
  previousUnitPrice?: number
  unitPrice?: number
}

export type CartLineSummary = {
  productId: string
  lineId: string
  name: string
  imageUrl: string | null
  size?: string
  toppings: string[]
  quantity: number
  unitPrice: number
  lineTotal: number
  available: number
}

export type CartSummary = {
  valid: boolean
  items: CartLineSummary[]
  itemCount: number
  total: number
  issues: CartIssue[]
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function normalizeToppings(toppings?: string[]): string[] {
  if (!Array.isArray(toppings)) return []

  const cleaned = toppings
    .filter((topping): topping is string => typeof topping === 'string')
    .map((topping) => topping.trim())
    .filter((topping) => topping !== '')

  return Array.from(new Set(cleaned)).sort()
}

export function getLineId(line: Pick<CartLineInput, 'productId' | 'size' | 'toppings'>): string {
  const size = typeof line.size === 'string' ? line.size.trim() : ''
  const toppings = normalizeToppings(line.toppings)

  if (size === '' && toppings.length === 0) return line.productId

  return `${line.productId}|${size}|${toppings.join(',')}`
}

function hasOwn(table: Record<string, number>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(table, key)
}

export function findDuplicateLine(items: CartLineInput[]): CartLineInput | undefined {
  const seen = new Set<string>()

  for (const item of items) {
    const lineId = getLineId(item)
    if (seen.has(lineId)) return item
    seen.add(lineId)
  }

  return undefined
}

export function computeUnitPrice(
  basePrice: number,
  size?: string,
  toppings?: string[],
): { unitPrice: number; invalidOptions: string[] } {
  const invalidOptions: string[] = []
  let sizeDelta = 0
  let toppingTotal = 0

  const normalizedSize = typeof size === 'string' ? size.trim() : ''
  if (normalizedSize !== '') {
    if (hasOwn(SIZE_PRICE_DELTAS, normalizedSize)) {
      sizeDelta = SIZE_PRICE_DELTAS[normalizedSize]
    } else {
      invalidOptions.push(`size ${normalizedSize}`)
    }
  }

  for (const topping of normalizeToppings(toppings)) {
    if (hasOwn(TOPPING_PRICES, topping)) {
      toppingTotal += TOPPING_PRICES[topping]
    } else {
      invalidOptions.push(`topping ${topping}`)
    }
  }

  return {
    unitPrice: roundMoney(basePrice + sizeDelta + toppingTotal),
    invalidOptions,
  }
}

function formatMoney(value: number): string {
  return `${value.toLocaleString('vi-VN')} VND`
}

export function buildCartSummary(
  items: CartLineInput[],
  products: CartProductRow[],
): CartSummary {
  const productsById = new Map(products.map((product) => [product.id, product] as const))

  const requestedByProduct = new Map<string, number>()
  for (const item of items) {
    requestedByProduct.set(
      item.productId,
      (requestedByProduct.get(item.productId) ?? 0) + item.quantity,
    )
  }

  const lines: CartLineSummary[] = []
  const issues: CartIssue[] = []
  const checkedProducts = new Set<string>() 

  for (const item of items) {
    const product = productsById.get(item.productId)

    if (!product) {
      if (!checkedProducts.has(item.productId)) {
        checkedProducts.add(item.productId)
        issues.push({
          productId: item.productId,
          code: 'PRODUCT_NOT_FOUND',
          message: `Sản phẩm mã ${item.productId} không tồn tại.`,
        })
      }
      continue
    }

    const lineId = getLineId(item)
    const { unitPrice, invalidOptions } = computeUnitPrice(
      product.price,
      item.size,
      item.toppings,
    )

    if (invalidOptions.length > 0) {
      issues.push({
        productId: product.id,
        lineId,
        code: 'INVALID_OPTION',
        message: `Tùy chọn không hợp lệ cho "${product.name}": ${invalidOptions.join(', ')}.`,
      })
    } else {
      lines.push({
        productId: product.id,
        lineId,
        name: product.name,
        imageUrl: product.imageUrl,
        size: item.size,
        toppings: normalizeToppings(item.toppings),
        quantity: item.quantity,
        unitPrice,
        lineTotal: roundMoney(unitPrice * item.quantity),
        available: product.stock,
      })

      if (typeof item.unitPrice === 'number' && roundMoney(item.unitPrice) !== unitPrice) {
        issues.push({
          productId: product.id,
          lineId,
          code: 'PRICE_CHANGED',
          message: `Giá của "${product.name}" đã thay đổi từ ${formatMoney(item.unitPrice)} thành ${formatMoney(unitPrice)}.`,
          previousUnitPrice: item.unitPrice,
          unitPrice,
        })
      }
    }

    if (checkedProducts.has(product.id)) continue
    checkedProducts.add(product.id)

    const requested = requestedByProduct.get(product.id) ?? item.quantity
    if (product.stock < 1) {
      issues.push({
        productId: product.id,
        code: 'OUT_OF_STOCK',
        message: `Sản phẩm "${product.name}" đã hết hàng.`,
        available: 0,
      })
    } else if (requested > product.stock) {
      issues.push({
        productId: product.id,
        code: 'INSUFFICIENT_STOCK',
        message: `Sản phẩm "${product.name}" chỉ còn ${product.stock} trong kho (giỏ đang có ${requested}).`,
        available: product.stock,
      })
    }
  }

  return {
    valid: issues.length === 0,
    items: lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    total: roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0)),
    issues,
  }
}
