/**
 * BrewLite - Automated tests for the Cart (frontend rules)
 * Covers FR-CART-02..09 in docs/requirements/cart/cart-srs.md
 * Run with: node scripts/test-cart.mjs   (or: cd frontend && npm test)
 *
 * The cart rules are TypeScript, so they are compiled with the TypeScript of
 * frontend/node_modules into a temp folder first, then the real code is tested.
 */
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ANSI = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
  reset: '\x1b[0m',
}

let passed = 0
let failed = 0

function check(name, fn) {
  try {
    fn()
    console.log(`  ${ANSI.green}✓ PASS${ANSI.reset} - ${name}`)
    passed++
  } catch (error) {
    console.log(`  ${ANSI.red}✗ FAIL${ANSI.reset} - ${name}`)
    console.log(`      ${String(error.message).split('\n')[0]}`)
    failed++
  }
}

const here = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(here, '..', 'frontend')
const cartDir = path.join(frontendDir, 'src', 'features', 'cart')
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brewlite-cart-test-'))

function compileCartRules() {
  let tsc
  try {
    tsc = createRequire(path.join(frontendDir, 'package.json')).resolve('typescript/bin/tsc')
  } catch {
    console.error('Không tìm thấy TypeScript. Chạy "npm install" trong thư mục frontend rồi thử lại.')
    process.exit(1)
  }

  execFileSync(
    process.execPath,
    [
      tsc, '--target', 'es2020', '--module', 'commonjs', '--strict', '--skipLibCheck',
      '--rootDir', cartDir, '--outDir', outDir,
      path.join(cartDir, 'types', 'index.ts'),
      path.join(cartDir, 'utils', 'cartLines.ts'),
      path.join(cartDir, 'utils', 'cartValidation.ts'),
    ],
    // Chạy trong thư mục tạm để không đọc tsconfig.json của dự án
    { cwd: outDir, stdio: 'inherit' },
  )

  const load = createRequire(path.join(outDir, 'loader.js'))
  return {
    lines: load(path.join(outDir, 'utils', 'cartLines.js')),
    validation: load(path.join(outDir, 'utils', 'cartValidation.js')),
  }
}

console.log(`\n${ANSI.bold}${ANSI.cyan}================================================================${ANSI.reset}`)
console.log(`${ANSI.bold}☕ BREWLITE — AUTOMATED TEST SUITE (CART: LINES, TOTALS, VALIDATION)${ANSI.reset}`)
console.log(`${ANSI.cyan}================================================================${ANSI.reset}\n`)

let rules
try {
  rules = compileCartRules()
} finally {
  // Bản biên dịch được nạp vào bộ nhớ xong thì có thể xóa thư mục tạm
  process.on('exit', () => fs.rmSync(outDir, { recursive: true, force: true }))
}

const { lines, validation } = rules

const cappuccinoM = { productId: 'p1', name: 'Cappuccino', unitPrice: 45000, stock: 24, quantity: 1, imageUrl: null, size: 'M', toppings: [] }
const traDaoL = { productId: 'p2', name: 'Trà đào', unitPrice: 49000, stock: 10, quantity: 2, imageUrl: null, size: 'L', toppings: [] }

console.log(`${ANSI.bold}Suite 1: Định danh dòng giỏ hàng (FR-CART-02, FR-CART-05)${ANSI.reset}`)

check('CART-T01: cùng sản phẩm + size + topping (khác thứ tự) -> cùng lineId', () => {
  const a = lines.getCartLineId({ productId: 'p1', size: 'L', toppings: ['pearl', 'cream'] })
  const b = lines.getCartLineId({ productId: 'p1', size: 'L', toppings: ['cream', 'pearl', 'cream'] })
  assert.equal(a, b)
})

check('CART-T02: khác size -> khác lineId', () => {
  assert.notEqual(
    lines.getCartLineId({ productId: 'p1', size: 'M' }),
    lines.getCartLineId({ productId: 'p1', size: 'L' }),
  )
})

check('CART-T03: khác tập topping -> khác lineId', () => {
  assert.notEqual(
    lines.getCartLineId({ productId: 'p1', size: 'M', toppings: ['pearl'] }),
    lines.getCartLineId({ productId: 'p1', size: 'M', toppings: ['cream'] }),
  )
})

check('CART-T04: không có tùy chọn -> lineId chính là productId', () => {
  assert.equal(lines.getCartLineId({ productId: 'p1' }), 'p1')
  assert.equal(lines.getCartLineId({ productId: 'p1', size: ' ', toppings: [] }), 'p1')
})

console.log(`\n${ANSI.bold}Suite 2: Thêm / sửa / xóa theo từng dòng (FR-CART-02, 04, 05)${ANSI.reset}`)

check('CART-T05: lineId chưa có -> thêm dòng mới', () => {
  const items = lines.upsertLine([cappuccinoM], traDaoL)
  assert.equal(items.length, 2)
})

check('CART-T06: cùng lineId -> cộng dồn đúng một dòng, biến thể khác của cùng sản phẩm giữ nguyên', () => {
  const sizeS = { ...cappuccinoM, size: 'S', quantity: 3 }
  let items = lines.upsertLine(lines.upsertLine([], cappuccinoM), sizeS)
  assert.equal(items.length, 2)
  items = lines.upsertLine(items, { ...cappuccinoM, quantity: 5 })
  assert.equal(items.length, 2)
  assert.equal(items.find((i) => i.size === 'M').quantity, 5)
  assert.equal(items.find((i) => i.size === 'S').quantity, 3)
})

check('CART-T07: setLineQuantity chỉ đổi đúng dòng được chọn', () => {
  const sizeS = { ...cappuccinoM, size: 'S', quantity: 3 }
  const items = lines.setLineQuantity([cappuccinoM, sizeS], lines.getCartLineId(sizeS), 7)
  assert.equal(items.find((i) => i.size === 'S').quantity, 7)
  assert.equal(items.find((i) => i.size === 'M').quantity, 1)
})

check('CART-T08: removeLine chỉ xóa đúng dòng, biến thể khác của cùng sản phẩm còn lại', () => {
  const sizeS = { ...cappuccinoM, size: 'S', quantity: 3 }
  const items = lines.removeLine([cappuccinoM, sizeS], lines.getCartLineId(cappuccinoM))
  assert.equal(items.length, 1)
  assert.equal(items[0].size, 'S')
})

console.log(`\n${ANSI.bold}Suite 3: Tính thành tiền và tổng tiền (FR-CART-07, 08, 11)${ANSI.reset}`)

check('CART-T09: thành tiền dòng = đơn giá × số lượng (49.000 × 2 = 98.000)', () => {
  assert.equal(lines.getLineTotal(traDaoL), 98000)
})

check('CART-T10: Cappuccino M×1 + Trà đào L×2 -> tổng 143.000, 3 sản phẩm', () => {
  const items = [cappuccinoM, traDaoL]
  assert.equal(lines.getTotalPrice(items), 143000)
  assert.equal(lines.getTotalItems(items), 3)
})

check('CART-T11: tổng được tính lại sau khi sửa số lượng và sau khi xóa dòng', () => {
  let items = [cappuccinoM, traDaoL]
  items = lines.setLineQuantity(items, lines.getCartLineId(traDaoL), 3)
  assert.equal(lines.getTotalPrice(items), 45000 + 49000 * 3)
  items = lines.removeLine(items, lines.getCartLineId(cappuccinoM))
  assert.equal(lines.getTotalPrice(items), 49000 * 3)
  assert.equal(lines.getTotalItems(items), 3)
})

check('CART-T12: giỏ rỗng -> tổng tiền 0 và 0 sản phẩm', () => {
  assert.equal(lines.getTotalPrice([]), 0)
  assert.equal(lines.getTotalItems([]), 0)
})

check('CART-T13: không bị sai số số thực (0,1 × 3 = 0,3)', () => {
  assert.equal(lines.getTotalPrice([{ ...cappuccinoM, unitPrice: 0.1, quantity: 3 }]), 0.3)
})

console.log(`\n${ANSI.bold}Suite 4: Kiểm tra dữ liệu (FR-CART-03, FR-CART-04)${ANSI.reset}`)

check('CART-T14: validateAddToCart từ chối productId rỗng, quantity 0/âm/thập phân/NaN, tồn kho không hợp lệ', () => {
  const ok = { productId: 'p1', quantity: 1 }
  assert.equal(validation.validateAddToCart({ ...ok, productId: '  ' }, 5), 'Không tìm thấy mã sản phẩm.')
  for (const quantity of [0, -1, 1.5, NaN]) {
    assert.equal(validation.validateAddToCart({ ...ok, quantity }, 5), 'Số lượng phải là số nguyên lớn hơn 0.')
  }
  for (const stock of [-1, 1.5, NaN]) {
    assert.equal(validation.validateAddToCart(ok, stock), 'Số lượng tồn kho không hợp lệ.')
  }
})

check('CART-T15: validateAddToCart từ chối sản phẩm hết hàng và số lượng vượt tồn kho', () => {
  assert.equal(validation.validateAddToCart({ productId: 'p1', quantity: 1 }, 0), 'Sản phẩm đã hết hàng.')
  assert.equal(validation.validateAddToCart({ productId: 'p1', quantity: 6 }, 5), 'Chỉ còn 5 sản phẩm trong kho.')
})

check('CART-T16: validateAddToCart chấp nhận dữ liệu hợp lệ (kể cả đúng bằng tồn kho)', () => {
  assert.equal(validation.validateAddToCart({ productId: 'p1', quantity: 2 }, 5), null)
  assert.equal(validation.validateAddToCart({ productId: 'p1', quantity: 5 }, 5), null)
})

check('CART-T17: validateCartQuantity từ chối 0, thập phân, vượt tồn kho; chấp nhận số hợp lệ', () => {
  const item = { ...cappuccinoM, stock: 4 }
  assert.equal(validation.validateCartQuantity(0, item), 'Số lượng phải là số nguyên lớn hơn 0.')
  assert.equal(validation.validateCartQuantity(2.5, item), 'Số lượng phải là số nguyên lớn hơn 0.')
  assert.equal(validation.validateCartQuantity(5, item), 'Số lượng không được vượt quá tồn kho (4).')
  assert.equal(validation.validateCartQuantity(4, item), null)
})

console.log(`\n${ANSI.bold}Suite 5: Khôi phục giỏ từ localStorage (FR-CART-09, NFR-CART-04)${ANSI.reset}`)

check('CART-T18: dữ liệu không phải mảng -> giỏ rỗng, không lỗi', () => {
  for (const raw of [undefined, null, 'x', 42, {}, { items: [] }]) {
    assert.deepEqual(lines.sanitizeCartItems(raw), [])
  }
})

check('CART-T19: bỏ dòng hỏng (thiếu tên, giá âm, quantity 0 hoặc thập phân), giữ dòng hợp lệ', () => {
  const out = lines.sanitizeCartItems([
    null,
    'x',
    { ...cappuccinoM, name: '' },
    { ...cappuccinoM, productId: 'bad1', unitPrice: -1 },
    { ...cappuccinoM, productId: 'bad2', quantity: 0 },
    { ...cappuccinoM, productId: 'bad3', quantity: 1.5 },
    { ...cappuccinoM, productId: 'bad4', stock: -2 },
    traDaoL,
  ])
  assert.equal(out.length, 1)
  assert.equal(out[0].productId, 'p2')
})

check('CART-T20: bỏ dòng trùng lineId và chuẩn hóa topping (sắp xếp, bỏ trùng)', () => {
  const out = lines.sanitizeCartItems([
    { ...traDaoL, toppings: ['pearl', 'cream', 'pearl'] },
    { ...traDaoL, toppings: ['cream', 'pearl'], quantity: 9 },
  ])
  assert.equal(out.length, 1)
  assert.deepEqual(out[0].toppings, ['cream', 'pearl'])
})

console.log(`\n${ANSI.cyan}----------------------------------------------------------------${ANSI.reset}`)
console.log(`Test Results: ${ANSI.green}${passed} Passed${ANSI.reset}, ${failed > 0 ? ANSI.red : ''}${failed} Failed${ANSI.reset}`)
if (failed === 0) {
  console.log(`${ANSI.green}✓ ALL CART TESTS PASSED${ANSI.reset}\n`)
} else {
  process.exitCode = 1
}
