import { Injectable } from '@nestjs/common'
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

  async saveCart(clientId: string, items: CartItemDto[]) {
    const cart = await this.prisma.cart.upsert({
      where: { clientId },
      create: { clientId },
      update: {},
    })

    // Replace all items
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } })
    if (items && items.length > 0) {
      await this.prisma.cartItem.createMany({
        data: items.map((it) => ({
          cartId: cart.id,
          productId: it.productId,
          quantity: it.quantity,
          unitPrice: it.unitPrice ?? null,
          size: it.size ?? null,
          toppings: Array.isArray(it.toppings) ? it.toppings.join(',') : (it.toppings ?? null),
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