# Thay đổi từ 28/11 đến hiện tại

Ngày tạo: 2026-11-30 12:53

## feat: improve order history (cancel actions, complete visibility) and full-stack fixes
- Commit: 11f08e9
- Ngày: 2026-11-30
- File thay đổi:
  - M	README.md
  - M	backend/prisma/schema.prisma
  - M	backend/prisma/seed.mjs
  - M	backend/src/modules/cart/cart.service.ts
  - M	backend/src/modules/orders/orders.service.ts
  - M	backend/src/modules/payments/payments.controller.ts
  - M	backend/src/modules/payments/payments.service.ts
  - M	backend/test/orders.service.test.mjs
  - M	backend/test/payments.service.test.mjs
  - M	docker-compose.yml
  - M	frontend/src/app/layout.tsx
  - M	frontend/src/app/orders/[id]/page.tsx
  - M	frontend/src/app/products/loading.tsx
  - A	frontend/src/components/common/AuthGuard.tsx
  - M	frontend/src/features/cart/components/CartBadge.tsx
  - M	frontend/src/features/order-history/components/OrderHistory.module.css
  - M	frontend/src/features/order-history/components/OrderHistoryCard.tsx
  - M	frontend/src/features/order-history/components/OrderHistoryDetail.tsx
  - M	frontend/src/features/order-history/components/OrderHistoryList.tsx
  - M	frontend/src/features/order/components/OrderDetailModal.tsx

## bß╗Å chß╗⌐c n─âng t├¼m kiß║┐m ─æ╞ín h├áng v├á sß╗¡a api sß╗¡a th├┤ng tin product
- Commit: f361e85
- Ngày: 2026-11-29
- File thay đổi:
  - M	backend/src/modules/products/products.controller.ts
  - M	backend/src/modules/products/products.service.ts
  - A	frontend/src/app/admin/products/page.tsx
  - M	frontend/src/features/order-history/components/OrderHistoryFilters.tsx
  - M	frontend/src/features/order-history/components/OrderHistoryList.tsx

## sß╗¡a tragn order history v├á sß╗¡a lß╗ùi gß╗ìi sai t├¬n h├ám
- Commit: a864a14
- Ngày: 2026-11-29
- File thay đổi:
  - M	backend/src/modules/products/products.service.ts
  - M	frontend/src/features/order-history/components/OrderHistoryList.tsx
  - M	frontend/src/features/order-history/hooks/useOrderHistory.ts
  - M	frontend/src/features/order-history/hooks/useOrderHistoryDetail.ts

## sß╗¡a lß║íi frontend vß║½n hiß╗ân thß╗ï c├íc ph╞░╞íng thß╗⌐c thanh to├ín kh├íc
- Commit: a3c2cae
- Ngày: 2026-11-29
- File thay đổi:
  - M	frontend/src/app/payment/page.tsx

## lß║Ñy paymet method cß╗ºa order thay v├¼ lß║Ñy method kh├íc
- Commit: 4a5ab0a
- Ngày: 2026-11-29
- File thay đổi:
  - M	backend/src/modules/payments/payments.service.ts

## sß╗¡a lß╗ùi cart kh├┤ng load khi ─æ─âng nhß║¡p lß║íi
- Commit: db3884d
- Ngày: 2026-11-29
- File thay đổi:
  - M	frontend/src/features/cart/components/CartProvider.tsx

## sß╗¡a docker composer ─æß╗â chß║íy full stack
- Commit: d526f15
- Ngày: 2026-11-29
- File thay đổi:
  - M	backend/Dockerfile
  - M	docker-compose.yml

## cß║úi thiß╗çn validation v├á business logic cß╗ºa order tr├ính ─æß╗òi trnajg th├íi sai
- Commit: 23ff9f5
- Ngày: 2026-11-29
- File thay đổi:
  - M	.env.example
  - M	backend/src/modules/orders/dto/create-order.dto.ts
  - M	backend/src/modules/payments/dto/create-payment.dto.ts
  - M	backend/test/orders.service.test.mjs
  - M	frontend/src/app/payment/page.tsx
  - M	frontend/src/features/order-history/services/orderHistoryApi.ts
  - M	frontend/src/features/order/hooks/useCreateOrder.ts

## sß╗¡a c├íc quy tr├¼nh nghiß╗çp vß╗Ñ cß╗ºa giß╗Å h├áng, promocode, order
- Commit: 7f71589
- Ngày: 2026-11-28
- File thay đổi:
  - M	backend/prisma/schema.prisma
  - M	backend/prisma/seed.mjs
  - M	backend/src/modules/admin/admin.controller.ts
  - M	backend/src/modules/auth/auth.service.ts
  - M	backend/src/modules/auth/jwt.strategy.ts
  - M	backend/src/modules/cart/cart.controller.ts
  - M	backend/src/modules/cart/cart.module.ts
  - M	backend/src/modules/cart/cart.service.ts
  - M	backend/src/modules/orders/orders.controller.ts
  - M	backend/src/modules/orders/orders.service.ts
  - M	frontend/src/app/auth/login/page.tsx
  - M	frontend/src/app/auth/register/page.tsx
  - M	frontend/src/features/cart/components/CartProvider.tsx
  - A	frontend/src/features/cart/services/cartApi.ts
  - M	frontend/src/features/order/components/OrderDetailModal.tsx
  - M	frontend/src/services/api/index.ts

## th├¬m validate
- Commit: 0810399
- Ngày: 2026-11-28
- File thay đổi:
  - M	backend/src/modules/orders/dto/create-order.dto.ts
