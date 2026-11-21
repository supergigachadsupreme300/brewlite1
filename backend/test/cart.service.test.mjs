import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)

require('reflect-metadata')
const calc = require('../dist/modules/cart/cart.calculator.js')
const { CartService } = require('../dist/modules/cart/cart.service.js')
// --- DTO-IMPORTS-START ---
const { plainToInstance } = require('class-transformer')
const { validate } = require('class-validator')
const { ValidateCartDto } = require('../dist/modules/cart/dto/validate-cart.dto.js')
// --- DTO-IMPORTS-END ---

const CAPPUCCINO = { id: 'p1', name: 'Cappuccino', imageUrl: null, price: 45000, stock: 24 }
const TRA_DAO = { id: 'p2', name: 'Trà đào', imageUrl: null, price: 39000, stock: 10 }

function fakePrisma(rows) {
  const calls = []
  return {
    calls,
    product: {
      findMany: async (args) => {
        calls.push(args)
        return rows.filter((row) => args.where.id.in.includes(row.id))
      },
    },
  }
}

describe('Backend Cart - tính giá và kiểm tra giỏ hàng (FR-CART-07, 08, 12)', () => {
  it('CART-B01: đơn giá = giá sản phẩm + phụ thu size + topping; Cappuccino M×1 + Trà đào L×2 = 143.000', () => {
    const summary = calc.buildCartSummary(
      [
        { productId: 'p1', quantity: 1, size: 'M' },
        { productId: 'p2', quantity: 2, size: 'L' },
      ],
      [CAPPUCCINO, TRA_DAO],
    )
    assert.equal(summary.valid, true)
    assert.equal(summary.items[0].unitPrice, 45000)
    assert.equal(summary.items[1].unitPrice, 49000)
    assert.equal(summary.items[1].lineTotal, 98000)
    assert.equal(summary.total, 143000)
    assert.equal(summary.itemCount, 3)
    assert.equal(calc.computeUnitPrice(39000, 'L', ['pearl', 'cream']).unitPrice, 67000)
  })

  it('CART-B02: không dùng giá client để tính tổng; giá lệch -> PRICE_CHANGED', () => {
    const summary = calc.buildCartSummary(
      [{ productId: 'p1', quantity: 2, size: 'M', unitPrice: 1 }],
      [CAPPUCCINO],
    )
    assert.equal(summary.total, 90000)
    assert.equal(summary.valid, false)
    assert.equal(summary.issues[0].code, 'PRICE_CHANGED')
    assert.equal(summary.issues[0].previousUnitPrice, 1)
    assert.equal(summary.issues[0].unitPrice, 45000)
  })

  it('CART-B03: giá client đúng -> không có PRICE_CHANGED', () => {
    const summary = calc.buildCartSummary(
      [{ productId: 'p2', quantity: 1, size: 'L', unitPrice: 49000 }],
      [TRA_DAO],
    )
    assert.equal(summary.valid, true)
    assert.deepEqual(summary.issues, [])
  })

  it('CART-B04: sản phẩm không tồn tại -> PRODUCT_NOT_FOUND và không tính vào tổng', () => {
    const summary = calc.buildCartSummary(
      [
        { productId: 'p1', quantity: 1 },
        { productId: 'zzz', quantity: 3 },
      ],
      [CAPPUCCINO],
    )
    assert.equal(summary.valid, false)
    assert.equal(summary.issues.length, 1)
    assert.equal(summary.issues[0].code, 'PRODUCT_NOT_FOUND')
    assert.equal(summary.total, 45000)
  })

  it('CART-B05: sản phẩm hết hàng -> OUT_OF_STOCK', () => {
    const summary = calc.buildCartSummary(
      [{ productId: 'p1', quantity: 1 }],
      [{ ...CAPPUCCINO, stock: 0 }],
    )
    assert.equal(summary.issues[0].code, 'OUT_OF_STOCK')
    assert.equal(summary.valid, false)
  })

  it('CART-B06: các size của một sản phẩm dùng chung tồn kho, chỉ báo lỗi một lần', () => {
    const summary = calc.buildCartSummary(
      [
        { productId: 'p2', quantity: 6, size: 'M' },
        { productId: 'p2', quantity: 6, size: 'L' },
      ],
      [TRA_DAO],
    )
    assert.equal(summary.issues.length, 1)
    assert.equal(summary.issues[0].code, 'INSUFFICIENT_STOCK')
    assert.equal(summary.issues[0].available, 10)
    assert.equal(summary.items.length, 2)
  })

  it('CART-B07: đúng bằng tồn kho thì hợp lệ, hơn 1 thì INSUFFICIENT_STOCK', () => {
    assert.equal(calc.buildCartSummary([{ productId: 'p2', quantity: 10 }], [TRA_DAO]).valid, true)
    const over = calc.buildCartSummary([{ productId: 'p2', quantity: 11 }], [TRA_DAO])
    assert.equal(over.issues[0].code, 'INSUFFICIENT_STOCK')
  })

  it('CART-B08: size/topping lạ -> INVALID_OPTION, dòng đó không vào tổng; khóa như "constructor" bị từ chối', () => {
    const summary = calc.buildCartSummary(
      [
        { productId: 'p1', quantity: 1, size: 'XL' },
        { productId: 'p2', quantity: 1, toppings: ['unknown'] },
        { productId: 'p1', quantity: 1, size: 'constructor' },
      ],
      [CAPPUCCINO, TRA_DAO],
    )
    assert.deepEqual(summary.issues.map((issue) => issue.code), ['INVALID_OPTION', 'INVALID_OPTION', 'INVALID_OPTION'])
    assert.equal(summary.items.length, 0)
    assert.equal(summary.total, 0)
  })

  it('CART-B09: dòng trùng = cùng sản phẩm + size + tập topping (không phân biệt thứ tự)', () => {
    const a = { productId: 'p1', quantity: 1, size: 'L', toppings: ['pearl', 'cream'] }
    const b = { productId: 'p1', quantity: 2, size: 'L', toppings: ['cream', 'pearl'] }
    assert.equal(calc.findDuplicateLine([a, b]), b)
    assert.equal(calc.findDuplicateLine([a, { ...b, size: 'M' }]), undefined)
    assert.equal(calc.getLineId({ productId: 'p1' }), 'p1')
  })

  it('CART-B10: làm tròn tiền, không sai số số thực (0,1 × 3 = 0,3)', () => {
    const summary = calc.buildCartSummary(
      [{ productId: 'f', quantity: 3 }],
      [{ id: 'f', name: 'x', imageUrl: null, price: 0.1, stock: 9 }],
    )
    assert.equal(summary.total, 0.3)
  })
})

describe('Backend CartService.validate', () => {
  it('CART-B11: cùng dòng xuất hiện hai lần -> BadRequestException', async () => {
    const service = new CartService(fakePrisma([CAPPUCCINO]))
    await assert.rejects(
      () =>
        service.validate([
          { productId: 'p1', quantity: 1, size: 'M' },
          { productId: 'p1', quantity: 2, size: 'M' },
        ]),
      { name: 'BadRequestException' },
    )
  })

  it('CART-B12: chỉ truy vấn các productId khác nhau và trả về bản tóm tắt tính từ database', async () => {
    const prisma = fakePrisma([CAPPUCCINO, TRA_DAO])
    const service = new CartService(prisma)
    const summary = await service.validate([
      { productId: 'p1', quantity: 1, size: 'M' },
      { productId: 'p1', quantity: 1, size: 'L' },
      { productId: 'p2', quantity: 2 },
    ])
    assert.equal(prisma.calls.length, 1)
    assert.deepEqual(prisma.calls[0].where.id.in, ['p1', 'p2'])
    assert.equal(summary.total, 45000 + 55000 + 78000)
    assert.equal(summary.valid, true)
  })
})

// --- DTO-TESTS-START ---
describe('Backend Cart DTO (class-validator) - FR-CART-12', () => {
  const errorsFor = (body) => validate(plainToInstance(ValidateCartDto, body))
  const goodItem = { productId: 'p1', quantity: 2, size: 'M', toppings: ['pearl'], unitPrice: 45000 }

  it('CART-B13: body hợp lệ được chấp nhận', async () => {
    assert.equal((await errorsFor({ items: [goodItem] })).length, 0)
  })

  it('CART-B14: quantity 0, thập phân hoặc chuỗi đều bị từ chối', async () => {
    for (const quantity of [0, -1, 1.5, '2']) {
      assert.ok((await errorsFor({ items: [{ ...goodItem, quantity }] })).length > 0, `quantity=${quantity}`)
    }
  })

  it('CART-B15: items rỗng hoặc thiếu bị từ chối', async () => {
    assert.ok((await errorsFor({ items: [] })).length > 0)
    assert.ok((await errorsFor({})).length > 0)
  })

  it('CART-B16: lỗi trong từng dòng (validate lồng nhau) vẫn được phát hiện', async () => {
    assert.ok((await errorsFor({ items: [goodItem, { ...goodItem, productId: '' }] })).length > 0)
  })

  it('CART-B17: topping không phải chuỗi hoặc unitPrice âm bị từ chối', async () => {
    assert.ok((await errorsFor({ items: [{ ...goodItem, toppings: [1, 2] }] })).length > 0)
    assert.ok((await errorsFor({ items: [{ ...goodItem, unitPrice: -1 }] })).length > 0)
  })
})
// --- DTO-TESTS-END ---
