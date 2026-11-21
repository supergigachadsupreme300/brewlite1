'use client'

import { create } from 'zustand'
import {
  createJSONStorage,
  persist,
} from 'zustand/middleware'

import type {
  AddToCartDTO,
  CartActionResult,
  CartItem,
} from '../types'

import {
  validateAddToCart,
  validateCartQuantity,
} from '../utils/cartValidation'

import {
  findLine,
  getCartLineId,
  getTotalItems,
  getTotalPrice,
  normalizeToppings,
  removeLine,
  sanitizeCartItems,
  setLineQuantity,
  upsertLine,
} from '../utils/cartLines'

type ProductForCart = {
  productId: string
  name: string
  unitPrice: number
  stock: number
  imageUrl?: string | null
}

type CartState = {
  items: CartItem[]

  addItem: (
    product: ProductForCart,
    input: AddToCartDTO,
  ) => CartActionResult

  updateQuantity: (
    lineId: string,
    quantity: number,
  ) => CartActionResult

  removeItem: (lineId: string) => void
  clearCart: () => void

  getTotalItems: () => number
  getTotalPrice: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, input) => {
        const validationMessage = validateAddToCart(
          input,
          product.stock,
        )

        if (validationMessage) {
          return {
            success: false,
            message: validationMessage,
          }
        }

        const unitPrice =
          typeof input.unitPrice === 'number'
            ? input.unitPrice
            : product.unitPrice

        if (
          !Number.isFinite(unitPrice) ||
          unitPrice < 0
        ) {
          return {
            success: false,
            message: 'Giá sản phẩm không hợp lệ.',
          }
        }

        if (
          !product.name?.trim() ||
          product.productId !== input.productId
        ) {
          return {
            success: false,
            message: 'Thông tin sản phẩm không hợp lệ.',
          }
        }

        const toppings = normalizeToppings(input.toppings)

        const lineId = getCartLineId({
          productId: input.productId,
          size: input.size,
          toppings,
        })

        const current = findLine(get().items, lineId)

        const nextQuantity =
          (current?.quantity ?? 0) + input.quantity

        if (nextQuantity > product.stock) {
          return {
            success: false,
            message: `Trong giỏ đã có ${
              current?.quantity ?? 0
            }; tồn kho chỉ còn ${product.stock}.`,
          }
        }

        set((state) => ({
          items: upsertLine(state.items, {
            productId: product.productId,
            name: product.name,
            unitPrice,
            stock: product.stock,
            quantity: nextQuantity,
            imageUrl: product.imageUrl ?? null,
            size: input.size,
            toppings,
          }),
        }))

        return {
          success: true,
          message: 'Đã thêm sản phẩm vào giỏ hàng.',
        }
      },

      updateQuantity: (lineId, quantity) => {
        const item = findLine(get().items, lineId)

        if (!item) {
          return {
            success: false,
            message: 'Không tìm thấy sản phẩm trong giỏ.',
          }
        }

        const validationMessage = validateCartQuantity(
          quantity,
          item,
        )

        if (validationMessage) {
          return {
            success: false,
            message: validationMessage,
          }
        }

        set((state) => ({
          items: setLineQuantity(state.items, lineId, quantity),
        }))

        return {
          success: true,
          message: 'Đã cập nhật số lượng.',
        }
      },

      removeItem: (lineId) => {
        set((state) => ({
          items: removeLine(state.items, lineId),
        }))
      },

      clearCart: () => {
        set({ items: [] })
      },

      getTotalItems: () => {
        return getTotalItems(get().items)
      },

      getTotalPrice: () => {
        return getTotalPrice(get().items)
      },
    }),
    {
      name: 'brewlite-cart',
      storage: createJSONStorage(() => localStorage),

      skipHydration: true,

      merge: (persisted, current) => ({
        ...current,
        items: sanitizeCartItems(
          (persisted as { items?: unknown } | undefined)?.items,
        ),
      }),
    },
  ),
)
