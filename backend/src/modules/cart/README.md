# Cart module (backend)

Kiểm tra và tính giá giỏ hàng phía server. Giỏ hàng **không lưu ở server**: client giữ giỏ
(Zustand + localStorage, xem `frontend/src/features/cart`) và gửi các dòng lên để server xác nhận.
Bảng `Cart`/`CartItem` trong Prisma hiện chưa được dùng (xem ADR 005, 006 trong `docs/architecture/adr`).

## Endpoint

| Method | Đường dẫn | Mô tả |
| --- | --- | --- |
| GET | `/cart` | Ping (giữ nguyên cho Postman collection) |
| POST | `/cart/validate` | Kiểm tra giỏ, tính lại giá từ database. Trả `200` hoặc `400` |

Body của `POST /cart/validate` (`ValidateCartDto`):

```json
{
  "items": [
    { "productId": "…", "quantity": 2, "size": "L", "toppings": ["pearl"], "unitPrice": 57000 }
  ]
}
```

| Trường | Quy tắc |
| --- | --- |
| `items` | mảng 1 đến 50 dòng |
| `items[].productId` | chuỗi, không rỗng |
| `items[].quantity` | số nguyên ≥ 1 |
| `items[].size` | tùy chọn, chuỗi |
| `items[].toppings` | tùy chọn, mảng chuỗi (tối đa 10) |
| `items[].unitPrice` | tùy chọn, số ≥ 0. Chỉ là giá khách đã thấy, dùng để phát hiện giá đổi, **không** dùng để tính tổng |

Body sai trả `400` (do `ValidationPipe` toàn cục). Cùng một dòng (sản phẩm + size + tập topping) xuất hiện hai lần cũng là `400`.

## Kết quả

```json
{
  "valid": false,
  "items": [
    {
      "productId": "…", "lineId": "…|L|pearl", "name": "Trà đào", "imageUrl": null,
      "size": "L", "toppings": ["pearl"], "quantity": 2,
      "unitPrice": 57000, "lineTotal": 114000, "available": 10
    }
  ],
  "itemCount": 2,
  "total": 114000,
  "issues": [
    { "productId": "…", "code": "INSUFFICIENT_STOCK", "message": "…", "available": 1 }
  ]
}
```

`valid` là `true` khi `issues` rỗng. Mã lỗi:

| `code` | Ý nghĩa |
| --- | --- |
| `PRODUCT_NOT_FOUND` | Không có sản phẩm (dòng bị loại khỏi `items` và `total`) |
| `OUT_OF_STOCK` | Tồn kho bằng 0 |
| `INSUFFICIENT_STOCK` | Số lượng yêu cầu vượt tồn kho. Mọi size/topping của một sản phẩm dùng chung tồn kho |
| `INVALID_OPTION` | Size hoặc topping không có trong bảng giá (dòng bị loại khỏi tổng) |
| `PRICE_CHANGED` | `unitPrice` client gửi khác giá server tính |

## Quy tắc giá

`đơn giá = Product.price + phụ thu size + tổng phụ thu topping`, thành tiền = đơn giá × số lượng,
tổng = tổng thành tiền, làm tròn 2 chữ số thập phân. Bảng phụ thu nằm trong `cart.constants.ts`
và **phải khớp** với `AddToCartButton.tsx` ở frontend.

## Dùng lại trong module orders (khuyến nghị)

Hiện `OrdersService.create` kiểm tra tồn kho và mã khuyến mãi rồi tính `total` từ các dòng, nhưng
`unitPrice` và `lineTotal` của từng dòng vẫn lấy từ client. Có thể dùng lại `CartService`:

```ts
// orders.module.ts: imports: [CartModule]
const summary = await this.cartService.validate(dto.items)
const blocking = summary.issues.filter((issue) => issue.code !== 'PRICE_CHANGED')
if (blocking.length > 0) throw new BadRequestException(blocking)
// Dùng summary.items (unitPrice, lineTotal do server tính) để tính subtotal, rồi mới trừ mã khuyến mãi
```

Bỏ qua `PRICE_CHANGED` nếu muốn dùng giá server mà không bắt khách xác nhận lại.

## Kiểm thử

```bash
cd backend
npm run build
npm test        # chạy test/cart.service.test.mjs cùng test của orders
```

| Mã test | Nội dung |
| --- | --- |
| CART-B01…B10 | Tính giá, tồn kho, tùy chọn, làm tròn (`cart.calculator.ts`) |
| CART-B11, B12 | `CartService.validate` (dòng trùng, truy vấn database) |
| CART-B13…B17 | `ValidateCartDto` (class-validator) |

## Tệp

| Tệp | Vai trò |
| --- | --- |
| `dto/cart-item.dto.ts`, `dto/validate-cart.dto.ts` | DTO và quy tắc class-validator |
| `cart.constants.ts` | Bảng phụ thu size/topping, giới hạn kỹ thuật |
| `cart.calculator.ts` | Quy tắc tính giá và kiểm tra (thuần, không phụ thuộc Nest/Prisma) |
| `cart.service.ts` | Đọc sản phẩm bằng Prisma rồi gọi calculator |
| `cart.controller.ts` | `GET /cart`, `POST /cart/validate` |
