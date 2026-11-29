'use client'

import { useEffect, useRef } from 'react'

import {
  fetchProductDetail,
} from '../../product-detail/services/productDetailService'

import {
  registerCartBridge,
  unregisterCartBridge,
} from '../../product-detail/hooks/useAddToCart'

import type {
  AddToCartRequest,
} from '../../product-detail/types'

import { useCartStore } from '../stores/cartStore'
import {
  clearRemoteCart,
  fetchCart,
  getClientId,
  saveCart,
} from '../services/cartApi'

type CartProviderProps = {
  children: React.ReactNode
}

export function CartProvider({
  children,
}: CartProviderProps) {
  const addItem = useCartStore(
    (state) => state.addItem,
  )

  const saveTimer = useRef<any>(null)
  const currentClientId = useRef<string>(getClientId())

  useEffect(() => {
    // Khôi phục giỏ hàng đã lưu trong localStorage
    void useCartStore.persist.rehydrate()

    // Đăng ký cầu nối với Product Detail
    const handleAddToCart = async (
      request: AddToCartRequest,
    ) => {
      const product = await fetchProductDetail(
        request.productId,
      )

      const result = addItem(
        {
          productId: product.id,
          name: product.name,
          unitPrice: request.unitPrice ?? product.price,
          stock: product.stock,
          imageUrl: product.images[0] ?? null,
        },
        request,
      )

      if (!result.success) {
        throw new Error(result.message)
      }
    }

    registerCartBridge(handleAddToCart)

    const handleCartCleared = () => {
      useCartStore.getState().clearCart()
      try {
        useCartStore.persist.clearStorage()
      } catch {
        // ignore
      }
      const clientId = getClientId()
      void clearRemoteCart(clientId)
    }
    window.addEventListener('brewlite:cart-cleared', handleCartCleared)

    // Load cart from backend for the current user (if logged in)
    const loadCart = async () => {
      const clientId = getClientId()
      const token = localStorage.getItem('brewlite_token')
      if (!token) return
      const guestItems = useCartStore.getState().items
      const dbItems = await fetchCart(clientId)
      // Merge guest items into the user's DB cart
      const merged = [...dbItems]
      for (const g of guestItems) {
        const idx = merged.findIndex(
          (it) => it.productId === g.productId && it.size === g.size &&
            JSON.stringify(it.toppings ?? []) === JSON.stringify(g.toppings ?? []),
        )
        if (idx >= 0) {
          merged[idx] = { ...merged[idx], quantity: merged[idx].quantity + g.quantity }
        } else {
          merged.push(g)
        }
      }
      useCartStore.setState({ items: merged })
      void saveCart(clientId, merged)
    }
    void loadCart()

    // Sync cart to backend when it changes (debounced), for logged-in users
    const unsubscribe = useCartStore.subscribe((state) => {
      const token = localStorage.getItem('brewlite_token')
      if (!token) return
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        const clientId = getClientId()
        void saveCart(clientId, state.items)
      }, 500)
    })

    // On login/logout, reload or clear cart
    const handleAuthChanged = async () => {
      const token = localStorage.getItem('brewlite_token')
      const prevClientId = currentClientId.current
      if (!token) {
        // Persist the current cart to the previous user's DB cart (keep it for next login)
        const items = useCartStore.getState().items
        try { await saveCart(prevClientId, items) } catch {}
        // Reset local UI cart, but keep the remote cart intact
        useCartStore.getState().clearCart()
        try { useCartStore.persist.clearStorage() } catch {}
        currentClientId.current = getClientId()
      } else {
        currentClientId.current = getClientId()
        void loadCart()
      }
    }
    window.addEventListener('brewlite:auth-changed', handleAuthChanged)

    return () => {
      unregisterCartBridge()
      window.removeEventListener('brewlite:cart-cleared', handleCartCleared)
      window.removeEventListener('brewlite:auth-changed', handleAuthChanged)
      unsubscribe()
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [addItem])

  return <>{children}</>
}