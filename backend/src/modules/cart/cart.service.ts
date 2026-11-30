import { BadRequestException, Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'

export type CartItemDto = {
  productId: string
  quantity: number
  unitPrice?: number
  size?: string
  toppings?: string[]
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(clientId: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { clientId },
      include: { items: { include: { product: true } } },
    })
    if (!cart) return { clientId, items: [] }
    return {
      clientId,
      items: cart.items.map((i) => ({
        productId: i.productId,
        name: i.product.name,
        unitPrice: i.unitPrice ?? i.product.price,
        stock: i.product.stock,
        quantity: i.quantity,
        imageUrl: i.product.imageUrl,
        size: i.size ?? undefined,
        toppings: i.toppings ? i.toppings.split(',').filter(Boolean) : undefined,
      })),
    }
  }

  private static readonly SIZE_DELTAS: Record<string, number> = { S: -5000, M: 0, L: 10000 }
  private static readonly TOPPING_PRICES: Record<string, number> = { pearl: 8000, cream: 10000, caramel: 7000 }

  async saveCart(clientId: string, items: CartItemDto[]) {
    const cart = await this.prisma.cart.upsert({
      where: { clientId },
      create: { clientId },
      update: {},
    })

    // Validate & recompute each line server-side
    const validated: { productId: string; quantity: number; unitPrice: number; size: string | null; toppings: string | null }[] = []
    for (const it of items ?? []) {
      const product = await this.prisma.product.findUnique({ where: { id: it.productId } })
      if (!product) throw new BadRequestException(`Sản phẩm ${it.productId} không tồn tại.`)
      if (it.quantity > product.stock) throw new BadRequestException(`Sản phẩm ${product.name} chỉ còn ${product.stock} trong kho.`)

      const size = it.size ? String(it.size).trim().toUpperCase() : null
      if (size && !(size in CartService.SIZE_DELTAS)) throw new BadRequestException(`Size ${it.size} không hợp lệ.`)
      const toppings = Array.isArray(it.toppings) ? it.toppings.map((t) => String(t).trim()).filter(Boolean) : []
      for (const t of toppings) {
        if (!(t in CartService.TOPPING_PRICES)) throw new BadRequestException(`Topping ${t} không hợp lệ.`)
      }
      const unitPrice = product.price + (size ? CartService.SIZE_DELTAS[size] : 0) + toppings.reduce((s, t) => s + CartService.TOPPING_PRICES[t], 0)

      validated.push({
        productId: it.productId,
        quantity: it.quantity,
        unitPrice,
        size,
        toppings: toppings.length ? toppings.join(',') : null,
      })
    }

    // Replace all items
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
    if (validated.length > 0) {
      await this.prisma.cartItem.createMany({
        data: validated.map((it) => ({
          cartId: cart.id,
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          size: it.size,
          toppings: it.toppings,
        })),
      })
    }
    return this.getCart(clientId)
  }

  async clearCart(clientId: string) {
    const cart = await this.prisma.cart.findUnique({ where: { clientId } })
    if (cart) {
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
    }
    return { clientId, items: [] }
  }
}