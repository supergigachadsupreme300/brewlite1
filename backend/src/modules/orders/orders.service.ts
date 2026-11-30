import { Injectable, NotFoundException, BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { CreateOrderDto } from './dto/create-order.dto'
import { UpdateOrderStatusDto, ValidOrderStatus } from './dto/update-order-status.dto'

/**
 * BrewLite Order State Machine (Section 9.1 in Project Specification)
 * Happy path: PENDING -> PAID -> PREPARING -> READY -> COMPLETED
 * Exceptions:
 *  - PENDING -> PAYMENT_FAILED (thanh toán lỗi, có thể thử lại -> PAID hoặc CANCELLED)
 *  - PENDING, PREPARING -> CANCELLED (hủy đơn)
 * Terminal states: COMPLETED, CANCELLED
 */
export const ALLOWED_TRANSITIONS: Record<ValidOrderStatus, ValidOrderStatus[]> = {
  PENDING: ['PAID', 'PAYMENT_FAILED', 'CANCELLED'],
  PAYMENT_FAILED: ['PAID', 'CANCELLED'],
  PAID: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
}

export function assertTransition(currentStatus: string, nextStatus: string): void {
  const allowed = (ALLOWED_TRANSITIONS as any)[currentStatus] || []
  if (!allowed.includes(nextStatus)) {
    throw new BadRequestException(
      `Không thể chuyển trạng thái từ "${currentStatus}" sang "${nextStatus}". Chuyển tiếp hợp lệ: [${allowed.join(', ') || 'Trạng thái kết thúc, không thể thay đổi'}].`,
    )
  }
}

const SIZE_PRICE_DELTAS: Record<string, number> = { S: -5000, M: 0, L: 10000 }
const TOPPING_PRICES: Record<string, number> = { pearl: 8000, cream: 10000, caramel: 7000 }

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Creates a new order with stock verification and atomic stock decrement within a Prisma transaction.
   * Default state: PENDING
   */
  async create(createOrderDto: CreateOrderDto) {
    const { userId, items } = createOrderDto

    if (!items || items.length === 0) {
      throw new BadRequestException('Đơn hàng phải có ít nhất 1 sản phẩm.')
    }

    // Resolve or fallback to default customer
    let targetUserId = userId
    if (!targetUserId) {
      const firstUser = await this.prisma.user.findFirst()
      if (firstUser) {
        targetUserId = firstUser.id
      } else {
        const demoUser = await this.prisma.user.create({
          data: {
            email: 'customer@brewlite.com',
            name: createOrderDto.customerInfo?.customerName || 'Khách Nhận Tại Quầy',
          },
        })
        targetUserId = demoUser.id
      }
    }

    // Database transaction: verify stock, compute price server-side, create order
    return this.prisma.$transaction(async (tx) => {
      // Resolve promo code from DB (admin-managed), validate expiry and usage
      let discount = 0
      const promoCodeRaw = createOrderDto.promoCode?.trim().toUpperCase()
      if (promoCodeRaw) {
        const promo = await tx.promoCode.findUnique({ where: { code: promoCodeRaw } })
        if (!promo) {
          throw new BadRequestException('Mã khuyến mãi không hợp lệ.')
        }
        if (promo.expiresAt && promo.expiresAt < new Date()) {
          throw new BadRequestException('Mã khuyến mãi đã hết hạn.')
        }
        discount = promo.discount
        if (targetUserId) {
          const used = await tx.promoCodeUsage.findUnique({
            where: { userId_code: { userId: targetUserId, code: promoCodeRaw } },
          })
          if (used) {
            throw new BadRequestException('Mã khuyến mãi này đã được bạn sử dụng trước đó.')
          }
        }
      }

      // Verify each product exists, has enough stock, and compute price server-side
      const computedItems: { productId: string; quantity: number; size: string | null; toppings: string | null; unitPrice: number; lineTotal: number }[] = []
      for (const item of items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
        })

        if (!product) {
          throw new NotFoundException(`Sản phẩm mã "${item.productId}" không tồn tại trong hệ thống.`)
        }

        if (product.stock < item.quantity) {
          throw new BadRequestException(
            `Sản phẩm "${product.name}" hiện không đủ tồn kho (Còn lại: ${product.stock}, yêu cầu: ${item.quantity}).`,
          )
        }

        // Validate size
        const size = item.size ? String(item.size).trim().toUpperCase() : null
        if (size && !(size in SIZE_PRICE_DELTAS)) {
          throw new BadRequestException(`Size "${item.size}" không hợp lệ.`)
        }
        // Validate toppings
        const toppings = Array.isArray(item.toppings) ? item.toppings.map((t) => String(t).trim()).filter(Boolean) : []
        for (const t of toppings) {
          if (!(t in TOPPING_PRICES)) {
            throw new BadRequestException(`Topping "${t}" không hợp lệ.`)
          }
        }
        const sizeDelta = size ? SIZE_PRICE_DELTAS[size] : 0
        const toppingTotal = toppings.reduce((s, t) => s + TOPPING_PRICES[t], 0)
        const unitPrice = product.price + sizeDelta + toppingTotal
        const lineTotal = unitPrice * item.quantity

        computedItems.push({
          productId: item.productId,
          quantity: item.quantity,
          size,
          toppings: toppings.length ? toppings.join(',') : null,
          unitPrice,
          lineTotal,
        })
      }

      const subtotal = computedItems.reduce((s, it) => s + it.lineTotal, 0)
      const finalTotal = Math.max(0, subtotal - discount)

      // Create Order & OrderItems in PENDING status
      const createdOrder = await tx.order.create({
        data: {
          userId: targetUserId,
          total: finalTotal,
          status: 'PENDING',
          customerName: createOrderDto.customerInfo?.customerName,
          customerPhone: createOrderDto.customerInfo?.customerPhone,
          pickupType: createOrderDto.customerInfo?.pickupType,
          tableNumber: createOrderDto.customerInfo?.tableNumber,
          note: createOrderDto.customerInfo?.note,
          paymentMethod: createOrderDto.paymentMethod,
          promoCode: createOrderDto.promoCode ? createOrderDto.promoCode.trim().toUpperCase() : null,
          items: {
            create: computedItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              size: item.size,
              toppings: item.toppings,
              unitPrice: item.unitPrice,
              lineTotal: item.lineTotal,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          user: true,
        },
      })

      // Record promo code usage (one-time per user)
      if (promoCodeRaw && targetUserId) {
        try {
          await tx.promoCodeUsage.create({
            data: { userId: targetUserId, code: promoCodeRaw, orderId: createdOrder.id },
          })
        } catch (e) {
          throw new BadRequestException('Mã khuyến mãi này đã được bạn sử dụng trước đó.')
        }
      }

      return this.toOrderResponse(createdOrder)
    })
  }

  /**
   * Retrieves order details by ID
   */
  async findOne(id: string, user?: any) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        user: true,
        payments: true,
      },
    })

     if (!order) {
       throw new NotFoundException(`Đơn hàng #${id} không tồn tại.`)
     }

      if (user && user.role !== 'ADMIN') {
        const userId = user.sub ?? user.id
        if (order.userId !== userId) {
          throw new ForbiddenException('Bạn không có quyền xem đơn hàng này.')
        }
      }

     return this.toOrderResponse(order)
   }

  /**
   * Updates order status with strict lifecycle transition validation using assertTransition
   */
  async updateStatus(id: string, updateDto: UpdateOrderStatusDto, user?: any) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: { items: true },
    })
    if (!order) {
      throw new NotFoundException(`Đơn hàng #${id} không tồn tại.`)
    }

    if (!user) {
      throw new UnauthorizedException('Cần đăng nhập để thay đổi trạng thái đơn hàng.')
    }

    const isAdmin = user?.role === 'ADMIN'
    const nextStatus = updateDto.status

    // Non-admin users may only cancel their own orders that are still pending payment.
    if (!isAdmin) {
      if (nextStatus !== 'CANCELLED') {
        throw new ForbiddenException('Chỉ admin mới được thay đổi trạng thái đơn hàng.')
      }
      if (order.userId !== user?.sub && order.userId !== user?.id) {
        throw new ForbiddenException('Bạn không có quyền thao tác trên đơn hàng này.')
      }
      if (!['PENDING', 'PAYMENT_FAILED', 'PAID'].includes(order.status)) {
        throw new ForbiddenException('Chỉ có thể hủy đơn đang chờ thanh toán hoặc đã thanh toán.')
      }
    }

    const currentStatus = order.status

    // Assert state machine transition
    assertTransition(currentStatus, nextStatus)

    return this.prisma.$transaction(async (tx) => {
      // Deduct stock when transitioning to PAID (atomic guard).
      if (nextStatus === 'PAID') {
        const fullOrder = await tx.order.findUnique({
          where: { id },
          include: { items: true },
        })
        for (const item of fullOrder?.items ?? []) {
          const r = await tx.product.updateMany({
            where: { id: item.productId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          })
          if (r.count === 0) {
            throw new ConflictException(
              `Sản phẩm mã "${item.productId}" không đủ tồn kho. Vui lòng thử lại.`,
            )
          }
        }
      }

      const updated = await tx.order.update({
        where: { id },
        data: { status: nextStatus },
        include: {
          items: {
            include: {
              product: true,
            },
          },
          user: true,
          payments: true,
        },
      })

      // Restore stock when an order is cancelled, but only if stock was deducted
      // (i.e. the order had reached PAID or later).
      if (nextStatus === 'CANCELLED' && ['PAID', 'PREPARING', 'READY'].includes(order.status)) {
        for (const item of order.items) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          })
        }
        // Refund loyalty points if the order had been paid (never below 0).
        if (order.userId) {
          const points = Math.floor((order.total ?? 0) / 1000)
          if (points > 0) {
            const u = await tx.user.findUnique({ where: { id: order.userId } })
            const current = u?.loyaltyPoints ?? 0
            const next = Math.max(0, current - points)
            await tx.user.update({
              where: { id: order.userId },
              data: { loyaltyPoints: next },
            })
          }
        }
      }

      // On cancel: remove promo code usage so it can be reused.
      if (nextStatus === 'CANCELLED' && order.promoCode && order.userId) {
        try {
          await tx.promoCodeUsage.delete({
            where: { userId_code: { userId: order.userId, code: order.promoCode } },
          })
        } catch (e) {
          // ignore if not exists
        }
      }

      // Award loyalty points when transitioning to PAID.
      if (nextStatus === 'PAID' && order.userId) {
        const points = Math.floor((order.total ?? 0) / 1000)
        if (points > 0) {
          await tx.user.update({
            where: { id: order.userId },
            data: { loyaltyPoints: { increment: points } },
          })
        }
      }

      // Award loyalty points when an order becomes PAID.
      if (nextStatus === 'PAID' && order.userId) {
        const points = Math.floor((order.total ?? 0) / 1000)
        if (points > 0) {
          await tx.user.update({
            where: { id: order.userId },
            data: { loyaltyPoints: { increment: points } },
          })
        }
      }

      return this.toOrderResponse(updated)
    })
  }

  /**
   * Lists orders for a user or all orders
   */
   async findAll(userId?: string) {
     const orders = await this.prisma.order.findMany({
       where: userId ? { userId } : undefined,
       include: {
         items: {
           include: {
             product: true,
           },
         },
         user: true,
         payments: true,
       },
       orderBy: { createdAt: 'desc' },
     })
     return orders.map((order) => this.toOrderResponse(order))
   }

  private toOrderResponse(order: any) {
    return {
      ...order,
      customerInfo: order.customerName
        ? {
            customerName: order.customerName,
            customerPhone: order.customerPhone,
            pickupType: order.pickupType,
            tableNumber: order.tableNumber,
            note: order.note,
          }
        : null,
      paymentMethod: order.paymentMethod ?? null,
    }
  }
}
