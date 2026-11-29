
import { IsIn, IsNotEmpty, IsString } from 'class-validator'

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  orderId!: string

  @IsString()
  @IsIn(['WALLET', 'CARD', 'MOMO', 'BANK_TRANSFER'])
  method!: string

  @IsString()
  @IsNotEmpty()
  idempotencyKey!: string
}
