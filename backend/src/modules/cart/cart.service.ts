import { BadRequestException, Injectable } from '@nestjs/common'
import { PrismaService } from '../../prisma/prisma.service'
import {
  buildCartSummary,
  CartProductRow,
  CartSummary,
  findDuplicateLine,
} from './dto/cart.calculator'
import { CartItemDto } from './dto'

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async validate(items: CartItemDto[]): Promise<CartSummary> {
    const duplicate = findDuplicateLine(items)
    if (duplicate) {
      throw new BadRequestException(
        `Sản phẩm "${duplicate.productId}" xuất hiện nhiều lần với cùng size/topping; hãy gộp thành một dòng.`,
      )
    }

    const productIds = Array.from(new Set(items.map((item) => item.productId)))
    const products: CartProductRow[] = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, imageUrl: true, price: true, stock: true },
    })

    return buildCartSummary(items, products)
  }
}
