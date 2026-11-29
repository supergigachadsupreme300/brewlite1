import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common'
import type { Product } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'

export const DEFAULT_RELATED_LIMIT = 4
export const MAX_RELATED_LIMIT = 12

export const PRODUCT_DETAIL_SELECT = {
    id: true,
    name: true,
    description: true,
    imageUrl: true,
    price: true,
    stock: true,
    createdAt: true,
} as const

export type ProductDetailResponse = Pick<Product, keyof typeof PRODUCT_DETAIL_SELECT>

export function clampRelatedLimit(value: number | string | undefined): number {
    const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
    if (!Number.isFinite(parsed)) return DEFAULT_RELATED_LIMIT
    return Math.min(MAX_RELATED_LIMIT, Math.max(1, Math.trunc(parsed)))
}

@Injectable()
export class ProductsService {
    constructor(private readonly prisma: PrismaService) { }

    // ==========================================
    //  Lấy danh sách Menu
    // ==========================================
    async findAll(): Promise<ProductDetailResponse[]> {
        return this.prisma.product.findMany({
            select: PRODUCT_DETAIL_SELECT,
            orderBy: { createdAt: 'desc' },
        })
    }

    // ==========================================

    async findOne(id: string): Promise<ProductDetailResponse> {
        const product = await this.prisma.product.findUnique({
            where: { id },
            select: PRODUCT_DETAIL_SELECT,
        })

        if (!product) {
            throw new NotFoundException(`Product "${id}" was not found`)
        }

        return product
    }

    async findRelated(id: string, limit?: number | string): Promise<ProductDetailResponse[]> {
        const product = await this.prisma.product.findUnique({ where: { id }, select: { id: true } })

        if (!product) {
            throw new NotFoundException(`Product "${id}" was not found`)
        }

        return this.prisma.product.findMany({
            where: { id: { not: id } },
            orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
            take: clampRelatedLimit(limit),
            select: PRODUCT_DETAIL_SELECT,
        })
    }

    // ===== Admin: create / update / delete =====
    async create(data: { name: string; description?: string; imageUrl?: string; price: number; stock?: number }) {
        return this.prisma.product.create({
            data: {
                name: data.name,
                description: data.description ?? null,
                imageUrl: data.imageUrl ?? null,
                price: data.price,
                stock: data.stock ?? 0,
            },
            select: PRODUCT_DETAIL_SELECT,
        })
    }

    async update(id: string, data: Partial<{ name: string; description: string; imageUrl: string; price: number; stock: number }>) {
        const existing = await this.prisma.product.findUnique({ where: { id }, select: { id: true } })
        if (!existing) throw new NotFoundException(`Product "${id}" was not found`)
        const updateData: any = {}
        if (data.name !== undefined) updateData.name = data.name
        if (data.description !== undefined) updateData.description = data.description
        if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl
        if (data.price !== undefined) updateData.price = data.price
        if (data.stock !== undefined) updateData.stock = data.stock
        return this.prisma.product.update({
            where: { id },
            data: updateData,
            select: PRODUCT_DETAIL_SELECT,
        })
    }

    async remove(id: string) {
        const existing = await this.prisma.product.findUnique({ where: { id }, select: { id: true } })
        if (!existing) throw new NotFoundException(`Product "${id}" was not found`)
        await this.prisma.product.delete({ where: { id } })
        return { success: true }
    }
}