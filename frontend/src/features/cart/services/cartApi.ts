import { apiGet, apiPut, apiDelete } from '../../../services/api'
import type { CartItem } from '../types'

export function getClientId(): string {
  if (typeof window === 'undefined') return 'guest'
  const token = localStorage.getItem('brewlite_token')
  if (token) {
    const uid = localStorage.getItem('brewlite_user_id')
    if (uid) return uid
  }
  let guest = localStorage.getItem('brewlite_guest_id')
  if (!guest) {
    guest = 'guest_' + Math.random().toString(36).slice(2)
    localStorage.setItem('brewlite_guest_id', guest)
  }
  return guest
}

export async function fetchCart(clientId: string): Promise<CartItem[]> {
  try {
    const res = await apiGet<{ items: any[] }>(`/cart?clientId=${encodeURIComponent(clientId)}`)
    const items = Array.isArray(res?.items) ? res.items : []
    return items.map((it: any) => ({
      productId: it.productId,
      name: it.name || 'Sản phẩm',
      unitPrice: Number(it.unitPrice) || 0,
      stock: Number(it.stock) || 0,
      quantity: Number(it.quantity) || 1,
      imageUrl: it.imageUrl ?? null,
      size: it.size,
      toppings: Array.isArray(it.toppings) ? it.toppings : (it.toppings ? String(it.toppings).split(',').filter(Boolean) : undefined),
    }))
  } catch {
    return []
  }
}

export async function saveCart(clientId: string, items: CartItem[]): Promise<void> {
  try {
    await apiPut('/cart', {
      clientId,
      items: items.map((it) => ({
        productId: it.productId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        size: it.size,
        toppings: it.toppings,
      })),
    })
  } catch {
    // ignore
  }
}

export async function clearRemoteCart(clientId: string): Promise<void> {
  try {
    await apiDelete(`/cart?clientId=${encodeURIComponent(clientId)}`)
  } catch {
    // ignore
  }
}