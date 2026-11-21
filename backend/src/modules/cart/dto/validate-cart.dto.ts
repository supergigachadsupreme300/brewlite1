import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  ValidateNested,
} from 'class-validator'
import { MAX_CART_LINES } from './cart.constants'
import { CartItemDto } from './cart-item.dto'

export class ValidateCartDto {
  @IsArray({ message: 'items phải là mảng' })
  @ArrayNotEmpty({ message: 'items phải có ít nhất 1 sản phẩm' })
  @ArrayMaxSize(MAX_CART_LINES, {
    message: `items tối đa ${MAX_CART_LINES} dòng`,
  })
  @ValidateNested({ each: true })
  @Type(() => CartItemDto)
  items!: CartItemDto[]
}
