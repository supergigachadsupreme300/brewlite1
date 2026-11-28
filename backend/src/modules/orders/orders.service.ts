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
  PAID: ['PREPARING'],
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

    const subtotal = items.reduce(
      (sum, it) => sum + (it.lineTotal ?? it.quantity * it.unitPrice),
      0,
    )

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

    // Database transaction: Verify stock, create order, deduct stock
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
      const finalTotal = Math.max(0, subtotal - discount)

      // 1. Verify each product exists and has enough stock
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
      }

      // 2. Create Order & OrderItems in PENDING status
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
           items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              size: item.size || null,
              toppings: Array.isArray(item.toppings) ? item.toppings.join(',') : item.toppings || null,
              unitPrice: item.unitPrice,
              lineTotal: item.lineTotal ?? item.quantity * item.unitPrice,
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

      // 3. Atomically deduct stock, but only if enough stock remains.
      //    The condition `stock >= quantity` is evaluated by the DB in one statement,
      //    so concurrent orders cannot oversell even without a version column.
      for (const item of items) {
        const result = await tx.product.updateMany({
          where: { id: item.productId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        })

        if (result.count === 0) {
          throw new ConflictException(
            `Sản phẩm mã "${item.productId}" không đủ tồn kho (có thể vừa bị đặt bởi giao dịch khác). Vui lòng thử lại.`,
          )
        }
      }

        // Record promo code usage (one-time per user)
        if (createOrderDto.promoCode && targetUserId) {
          const code = createOrderDto.promoCode.trim().toUpperCase()
          try {
            await tx.promoCodeUsage.create({
              data: { userId: targetUserId, code, orderId: createdOrder.id },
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
      if (!['PENDING', 'PAYMENT_FAILED'].includes(order.status)) {
        throw new ForbiddenException('Chỉ có thể hủy đơn đang chờ thanh toán.')
      }
    }

    const currentStatus = order.status

    // Assert state machine transition
    assertTransition(currentStatus, nextStatus)

    return this.prisma.$transaction(async (tx) => {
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

      // Restore stock when an order is cancelled (stock was deducted at creation).
      if (nextStatus === 'CANCELLED') {
        for (const item of order.items) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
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
