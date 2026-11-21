import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common'
import { CartService } from './cart.service'
import { ValidateCartDto } from './dto'

@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  ping() {
    return { message: 'cart placeholder' }
  }

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  validate(@Body() dto: ValidateCartDto) {
    return this.cartService.validate(dto.items)
  }
}
