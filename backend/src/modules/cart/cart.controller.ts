import { Body, Controller, Delete, Get, Put, Query } from '@nestjs/common'
import { CartService } from './cart.service'

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@Query('clientId') clientId: string) {
    if (!clientId) return { clientId: null, items: [] }
    return this.cartService.getCart(clientId)
  }

  @Put()
  async saveCart(
    @Body() body: { clientId: string; items: any[] },
  ) {
    if (!body?.clientId) return { clientId: null, items: [] }
    return this.cartService.saveCart(body.clientId, body.items ?? [])
  }

  @Delete()
  async clearCart(@Query('clientId') clientId: string) {
    if (!clientId) return { clientId: null, items: [] }
    return this.cartService.clearCart(clientId)
  }
}