Further docs: see `docs/TEAM_GIT_WORKFLOW.md`.

## Frontend structure (detailed)

The frontend code lives in `frontend/src`. Team members should work inside their assigned feature folder (see ownership mapping below).

frontend/src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx
│   ├── auth/
│   │   ├── login/page.tsx
│   │   └── register/page.tsx
│   ├── products/
│   │   ├── page.tsx
│   │   └── [id]/page.tsx
│   ├── cart/page.tsx
│   ├── checkout/page.tsx
│   ├── payment/page.tsx
│   └── orders/
│       ├── page.tsx
│       ├── [id]/page.tsx
│       └── confirmation/page.tsx
|
├── features/
│   ├── auth/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/index.ts
│   │   └── index.ts
│   ├── product/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/index.ts
│   │   └── index.ts
│   ├── product-detail/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/index.ts
│   │   └── index.ts
│   ├── cart/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── stores/
│   │   ├── services/
│   │   ├── types/index.ts
│   │   └── index.ts
│   ├── order/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/index.ts
│   │   └── index.ts
│   ├── payment/
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/index.ts
│   │   └── index.ts
│   └── order-history/
│       ├── components/
│       ├── hooks/
│       ├── services/
│       ├── types/index.ts
│       └── index.ts
|
├── components/
│   ├── ui/
│   ├── layout/
│   └── common/
|
├── services/
│   └── api/index.ts
|
├── hooks/
├── stores/
├── types/
└── lib/

### Ownership mapping (7 members)
- Member 1 (auth): `features/auth/` and `app/auth/` (login/register)
- Member 2 (product): `features/product/` and `app/products/` (product list)
- Member 3 (product-detail): `features/product-detail/` and `app/products/[id]/` (product details)
- Member 4 (cart): `features/cart/` and `app/cart/` (cart functionality)
- Member 5 (order): `features/order/` and `app/checkout/` (checkout flow)
- Member 6 (payment): `features/payment/` and `app/payment/` (payment flow)
- Member 7 (order-history): `features/order-history/` and `app/orders/` (orders & history)

Follow the repository rules: shared API client in `src/services/api/`, shared UI in `src/components/`, and each feature should export a public surface from `index.ts`.
# BrewLite

BrewLite is a university Software Engineering project: a minimal e-commerce prototype for learning full-stack development.

Tech stack
- Frontend: Next.js (App Router) + React + TypeScript + TailwindCSS + Zustand
- Backend: NestJS + TypeScript + Prisma (PostgreSQL)
- Database: PostgreSQL (Docker Compose)
- API: REST/JSON
- Dev: Docker Compose, npm

Folder structure

```
BrewLite/
├── frontend/
├── backend/
├── docker-compose.yml
├── .gitignore
├── .env.example
├── README.md
└── docs/
```

Requirements
- Node.js (18+ recommended)
- npm
- Docker & Docker Compose (for running full stack)

Install dependencies (frontend and backend)

```bash
cd frontend
npm install

cd ../backend
npm install
```

Run frontend

```bash
cd frontend
npm run dev
# Open http://localhost:3000
```

Run backend

```bash
cd backend
npm run start:dev
# Backend listens on port 8000 by default
```

Run PostgreSQL (Docker Compose)

```bash
docker compose up -d db
```

Run entire stack (frontend, backend, db)

```bash
docker compose up --build
```

Prisma
- Schema: `backend/prisma/schema.prisma`
- To generate client after DB is up:

```bash
cd backend
npx prisma generate
```

Git workflow (team)

Branches:
- `main` — protected main branch
- `feature/<feature-name>` — feature branches (examples: `feature/auth`, `feature/product`)

Suggested process:
1. Pull the latest `main`.
2. Create `feature/<feature-name>` branch.
3. Implement feature locally.
4. Commit with clear messages.
5. Push branch and open a Pull Request.
6. Another team member reviews the PR.
7. Merge into `main` after approval.

Further docs: see `docs/TEAM_GIT_WORKFLOW.md`.


## Testing

### Automated tests (backend)

```bash
cd backend
npm test
```

Runs `node --test` over:
- `test/orders.service.test.mjs` — Order state machine (§9.1), empty-items validation, concurrency guard.
- `test/payments.service.test.mjs` — payment idempotency.

**Where to see results:** console output lists each test with `✓ PASS` / `✗ FAIL` and a final summary `X passed, Y failed`. All 12 tests should pass.

> Note: in this environment dependencies live under `backend/prisma/node_modules`, so run with
> `NODE_PATH=backend/prisma/node_modules npm test` (PowerShell: `$env:NODE_PATH='...'; npm test`).

### Test 1 — Đồng thời đặt hàng (concurrency / không bán quá tồn kho)

**Mục đích:** Đảm bảo khi nhiều khách đặt cùng lúc, tồn kho không bị âm (oversell).
**Cách test tự động:** test `should throw ConflictException when stock deduction loses the race (count 0)` mock `updateMany` trả `count: 0` và kiểm tra `create()` throw `ConflictException`.

**Cách test thủ công (curl, 2 terminal):**
```bash
# Terminal 1 & 2 chạy đồng thời (cùng lúc):
curl -X POST http://localhost:8000/orders -H "Content-Type: application/json" -H "Authorization: Bearer <TOKEN>" \
  -d '{"items":[{"productId":"prod_muoi_03","quantity":3,"unitPrice":39000,"lineTotal":117000}],"total":117000,"customerInfo":{"customerName":"A","customerPhone":"0912345678"}}'
```
Chạy 2 lệnh cùng lúc với stock = 5 (hoặc ít hơn 6). Kết quả mong đợi: một request thành công, request còn lại trả `409 Conflict` ("không đủ tồn kho / có thể vừa bị đặt bởi giao dịch khác"). Kiểm tra `GET /products` → stock không âm.

### Test 2 — Thanh toán nhiều lần 1 đơn hàng (idempotency)

**Mục đích:** Gửi cùng một `Idempotency-Key` nhiều lần không tạo thanh toán/đơn trùng, không trừ tiền 2 lần.
**Cách test tự động:** 2 test trong `payments.service.test.mjs`:
- Reuse key → trả về payment cũ (không tạo mới).
- Reuse key với order/method khác → throw `ConflictException`.

**Cách test thủ công (curl):**
```bash
KEY=$(uuidgen)
# Gọi 2 lần với cùng KEY:
curl -X POST http://localhost:8000/payments -H "Content-Type: application/json" \
  -d "{\"orderId\":\"<ORDER_ID>\",\"method\":\"WALLET\",\"idempotencyKey\":\"$KEY\"}"
curl -X POST http://localhost:8000/payments -H "Content-Type: application/json" \
  -d "{\"orderId\":\"<ORDER_ID>\",\"method\":\"WALLET\",\"idempotencyKey\":\"$KEY\"}"
```
Kết quả mong đợi: cả 2 trả cùng `paymentId`; chỉ có 1 bản ghi Payment trong DB; order status chỉ chuyển 1 lần.

### Xem kết quả ở đâu
- **Automated:** terminal output của `npm test` (pass/fail từng test + tổng kết).
- **Manual:** response JSON của curl/Postman; kiểm tra DB qua `GET /orders/:id`, `GET /products`, hoặc Prisma Studio (`npx prisma studio`).


## Test accounts

- **Customer:** `customer@brewlite.com` / `Password@123` (role USER) — has orders in all 7 statuses.
- **Admin:** `admin@example.com` / `Admin@123` (role ADMIN) — full permissions.
