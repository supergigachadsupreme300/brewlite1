import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator'
import { MAX_TOPPINGS_PER_LINE } from './cart.constants'

export class CartItemDto {
  @IsString({ message: 'productId phải là chuỗi' })
  @IsNotEmpty({ message: 'productId không được để trống' })
  productId!: string

  @IsInt({ message: 'quantity phải là số nguyên' })
  @Min(1, { message: 'quantity phải lớn hơn hoặc bằng 1' })
  quantity!: number

  @IsOptional()
  @IsString({ message: 'size phải là chuỗi' })
  size?: string

  @IsOptional()
  @IsArray({ message: 'toppings phải là mảng' })
  @ArrayMaxSize(MAX_TOPPINGS_PER_LINE, {
    message: `toppings tối đa ${MAX_TOPPINGS_PER_LINE} phần tử`,
  })
  @IsString({ each: true, message: 'mỗi topping phải là chuỗi' })
  toppings?: string[]

  @IsOptional()
  @IsNumber({}, { message: 'unitPrice phải là số' })
  @Min(0, { message: 'unitPrice không được âm' })
  unitPrice?: number
}
