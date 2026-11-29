import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common'
import {
    DEFAULT_RELATED_LIMIT,
    ProductDetailResponse,
    ProductsService,
} from './products.service'
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard'
import { Roles, RolesGuard } from '../../common/guards/roles.guard'

@Controller('products')
export class ProductsController {
    constructor(private readonly productsService: ProductsService) { }

    @Get()
    findAll(): Promise<ProductDetailResponse[]> {
        return this.productsService.findAll()
    }

    @Get(':id')
    findOne(@Param('id') id: string): Promise<ProductDetailResponse> {
        return this.productsService.findOne(id)
    }

    @Get(':id/related')
    findRelated(
        @Param('id') id: string,
        @Query('limit') limit?: string,
    ): Promise<ProductDetailResponse[]> {
        return this.productsService.findRelated(id, limit ?? DEFAULT_RELATED_LIMIT)
    }

    // ===== Admin: create / update / delete products =====
    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('ADMIN')
    @Post()
    create(@Body() body: any) {
        return this.productsService.create(body)
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('ADMIN')
    @Patch(':id')
    update(@Param('id') id: string, @Body() body: any) {
        return this.productsService.update(id, body)
    }

    @UseGuards(JwtAuthGuard, RolesGuard)
    @Roles('ADMIN')
    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.productsService.remove(id)
    }
}