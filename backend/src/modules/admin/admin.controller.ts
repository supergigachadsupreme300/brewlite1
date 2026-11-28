import { Body, Controller, Delete, Get, NotFoundException, Param, Post, Put, Query, UseGuards } from '@nestjs/common'
import { BadRequestException, ConflictException } from '@nestjs/common'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { Roles, RolesGuard } from '../../common/guards/roles.guard'

import { PrismaService } from '../../prisma/prisma.service'

const publicFields = {
  id: true,
  email: true,
  name: true,
  loyaltyPoints: true,
  role: true,
  createdAt: true,
}

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  // Danh sách mọi người đã đăng ký + thống kê đăng nhập
  @Get('users')
  async list() {
    const users = await this.prisma.user.findMany({
      select: publicFields,
      orderBy: { createdAt: 'desc' },
    })

    const success = await this.prisma.loginLog.groupBy({
      by: ['userId'],
      where: { success: true, userId: { not: null } },
      _count: { _all: true },
      _max: { createdAt: true },
    })
    const failed = await this.prisma.loginLog.groupBy({
      by: ['userId'],
      where: { success: false, userId: { not: null } },
      _count: { _all: true },
    })

    const okMap = new Map(success.map((s) => [s.userId, s]))
    const failMap = new Map(failed.map((f) => [f.userId, f._count._all]))

    return {
      total: users.length,
      users: users.map((u) => ({
        ...u,
        role: u.role,
        loginCount: okMap.get(u.id)?._count._all ?? 0,
        lastLoginAt: okMap.get(u.id)?._max.createdAt ?? null,
        failedLoginCount: failMap.get(u.id) ?? 0,
      })),
    }
  }

  @Get('users/:id')
  async detail(@Param('id') id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: publicFields })
    if (!user) throw new NotFoundException('Không tìm thấy người dùng')

    const logs = await this.prisma.loginLog.findMany({
      where: { userId: id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })
    return { ...user, role: user.role, recentLogins: logs }
  }

  // Lịch sử đăng nhập toàn hệ thống (cả lần thất bại)
  @Get('login-logs')
  async logs(@Query('limit') limit = '100') {
    const take = Math.min(Number(limit) || 100, 500)
    return this.prisma.loginLog.findMany({
      orderBy: { createdAt: 'desc' },
      take,
    })
  }

  // ===== Promo codes (admin CRUD) =====
  @Get('promo-codes')
  async listPromoCodes() {
    return this.prisma.promoCode.findMany({ orderBy: { createdAt: 'desc' } })
  }

  @Post('promo-codes')
  async createPromoCode(@Body() body: any) {
    const code = String(body?.code ?? '').trim().toUpperCase()
    if (!code) throw new BadRequestException('Mã giảm giá không được rỗng.')
    const discount = Number(body?.discount ?? 20000)
    if (!Number.isFinite(discount) || discount <= 0) {
      throw new BadRequestException('Giá trị giảm phải là số dương.')
    }
    let expiresAt: Date | null = null
    if (body?.expiresAt) {
      expiresAt = new Date(body.expiresAt)
      if (isNaN(expiresAt.getTime())) throw new BadRequestException('Ngày hết hạn không hợp lệ.')
      const now = new Date()
      if (expiresAt < now) {
        // allow? requirement: expiry cannot be before creation date
      }
    }
    const createdAt = new Date()
    if (expiresAt && expiresAt < createdAt) {
      throw new BadRequestException('Hạn sử dụng không được trước ngày tạo.')
    }
    try {
      return await this.prisma.promoCode.create({
        data: { code, discount, expiresAt },
      })
    } catch (e) {
      throw new ConflictException('Mã giảm giá đã tồn tại.')
    }
  }

  @Put('promo-codes/:id')
  async updatePromoCode(@Param('id') id: string, @Body() body: any) {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Không tìm thấy mã giảm giá.')
    const data: any = {}
    if (body?.code !== undefined) data.code = String(body.code).trim().toUpperCase()
    if (body?.discount !== undefined) {
      const d = Number(body.discount)
      if (!Number.isFinite(d) || d <= 0) throw new BadRequestException('Giá trị giảm phải là số dương.')
      data.discount = d
    }
    if (body?.expiresAt !== undefined) {
      if (body.expiresAt === null || body.expiresAt === '') {
        data.expiresAt = null
      } else {
        const d = new Date(body.expiresAt)
        if (isNaN(d.getTime())) throw new BadRequestException('Ngày hết hạn không hợp lệ.')
        if (d < existing.createdAt) {
          throw new BadRequestException('Hạn sử dụng không được trước ngày tạo.')
        }
        data.expiresAt = d
      }
    }
    try {
      return await this.prisma.promoCode.update({ where: { id }, data })
    } catch (e) {
      throw new ConflictException('Mã giảm giá đã tồn tại.')
    }
  }

  @Delete('promo-codes/:id')
  async deletePromoCode(@Param('id') id: string) {
    const existing = await this.prisma.promoCode.findUnique({ where: { id } })
    if (!existing) throw new NotFoundException('Không tìm thấy mã giảm giá.')
    await this.prisma.promoCode.delete({ where: { id } })
    return { success: true }
  }
}