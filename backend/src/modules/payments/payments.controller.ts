
import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common'
import { PaymentsService } from './payments.service'
import { CreatePaymentDto } from './dto/create-payment.dto'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get()
  ping() {
    return { message: 'payments module is running' }
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  processPayment(@Body() dto: CreatePaymentDto, @Req() req: any) {
    return this.paymentsService.processPayment(dto, req?.user)
  }
}
