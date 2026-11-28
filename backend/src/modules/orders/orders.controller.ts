import { Controller, Get, Post, Patch, Body, Param, Req, UseGuards } from '@nestjs/common'
import { OrdersService } from './orders.service'
import { CreateOrderDto } from './dto/create-order.dto'
import { UpdateOrderStatusDto } from './dto/update-order-status.dto'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { Roles, RolesGuard } from '../../common/guards/roles.guard'

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async create(@Body() createOrderDto: CreateOrderDto, @Req() req: any) {
    createOrderDto.userId = req.user?.sub || req.user?.id
    return this.ordersService.create(createOrderDto)
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async findMine(@Req() req: any) {
    return this.ordersService.findAll(req.user?.id)
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findOne(@Param('id') id: string, @Req() req: any) {
    return this.ordersService.findOne(id, req?.user)
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':id')
  async updateStatus(
    @Param('id') id: string,
    @Body() updateDto: UpdateOrderStatusDto,
    @Req() req: any,
  ) {
    return this.ordersService.updateStatus(id, updateDto, req?.user)
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  @Get()
  async findAll() {
    return this.ordersService.findAll()
  }
}
