
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import { CreatePaymentDto } from './dto/create-payment.dto'

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  async processPayment(dto: CreatePaymentDto, user?: any) {
    const existingPayment = await this.prisma.payment.findUnique({
      where: { idempotencyKey: dto.idempotencyKey },
    })

    if (existingPayment) {
      if (
        existingPayment.orderId !== dto.orderId ||
        existingPayment.method !== dto.method
      ) {
        throw new ConflictException(
          'Idempotency key was already used for another payment',
        )
      }

      return existingPayment
    }

    const order = await this.prisma.order.findUnique({
      where: { id: dto.orderId },
    })

    if (!order) {
      throw new NotFoundException('Order not found')
    }

    if (user && user.role !== 'ADMIN') {
      const userId = user.sub ?? user.id
      if (order.userId !== userId) {
        throw new ForbiddenException('Bạn không có quyền thanh toán đơn hàng này.')
      }
    }

    // Use the payment method already chosen on the order; fall back to the request.
    const method = order.paymentMethod || dto.method

    if (!Number.isFinite(order.total) || order.total <= 0) {
      throw new BadRequestException('Order total must be greater than zero')
    }

    if (!['PENDING', 'PAYMENT_FAILED'].includes(order.status)) {
      throw new ConflictException(
        `Order cannot be paid when status is ${order.status}`,
      )
    }

    const mockSuccess = !dto.idempotencyKey.startsWith('fail-')

    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          amount: order.total,
          method,
          status: 'PENDING',
          idempotencyKey: dto.idempotencyKey,
        },
      })

      const paymentStatus = mockSuccess ? 'SUCCESS' : 'FAILED'
      let orderStatus = mockSuccess ? 'PAID' : 'PAYMENT_FAILED'

      // Deduct stock only when paying (atomic guard against oversell).
      let stockOk = true
      if (mockSuccess) {
        for (const item of (order as any).items ?? []) {}
        // fetch order items
        const fullOrder = await tx.order.findUnique({
          where: { id: order.id },
          include: { items: true },
        })
        for (const item of fullOrder?.items ?? []) {
          const r = await tx.product.updateMany({
            where: { id: item.productId, stock: { gte: item.quantity } },
            data: { stock: { decrement: item.quantity } },
          })
          if (r.count === 0) {
            stockOk = false
            break
          }
        }
        if (!stockOk) {
          throw new ConflictException(
            'Sản phẩm không đủ tồn kho (có thể vừa bị đặt bởi giao dịch khác). Vui lòng thử lại.',
          )
        }
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: { status: paymentStatus },
      })

      await tx.order.update({
        where: { id: order.id },
        data: { status: orderStatus, paymentMethod: method },
      })

      // Award loyalty points when an order is successfully paid.
      if (paymentStatus === 'SUCCESS' && order.userId) {
        const points = Math.floor(order.total / 1000)
        if (points > 0) {
          await tx.user.update({
            where: { id: order.userId },
            data: { loyaltyPoints: { increment: points } },
          })
        }
      }

      return {
        paymentId: updatedPayment.id,
        orderId: order.id,
        amount: updatedPayment.amount,
        method: updatedPayment.method,
        paymentStatus,
        orderStatus,
        message: mockSuccess
          ? 'Payment successful'
          : 'Payment failed. Please try again.',
      }
    })
  }
}
