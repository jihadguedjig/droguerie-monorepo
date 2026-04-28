# Droguerie — Monorepo (ERP / POS)

Monorepo **1A**: `apps/frontend` + `apps/backend`.  
**Backend 2A**: NestJS + Prisma + MySQL.

## Frontend (admin UI)

Based on the Vercel template **[Next.js & shadcn/ui Admin Dashboard](https://vercel.com/templates/next.js/next-js-and-shadcn-ui-admin-dashboard)** (upstream: [`arhamkhnz/next-shadcn-admin-dashboard`](https://github.com/arhamkhnz/next-shadcn-admin-dashboard)).

ERP modules are added **on top of** that shell: sidebar entries under **Droguerie** and routes under `/dashboard/erp/*`. Template demo pages (Default, CRM, Finance, …) stay available for reference.

## Backend (API)

NestJS app in `apps/backend`:

- `GET /api/v1/health`
- `GET /api/v1/products/search?q=` — product SKU / name / barcode search (Prisma)

Extend with Nest modules (`clients`, `sales`, `stock`, …) as you grow features.

## Prerequisites

- Node 22+ (as used by the template toolchain)
- pnpm
- MySQL

## Setup

1. Root env hints: see `.env.example`.

2. **Backend** — copy `apps/backend/.env.example` → `apps/backend/.env`, set `DATABASE_URL`, then:

```bash
pnpm install
cd apps/backend && pnpm db:push && pnpm db:seed
```

3. **Frontend** — copy root `.env.example` values into `apps/frontend/.env.local` (at least `NEXT_PUBLIC_API_URL=http://localhost:4000`).

4. From repo root, run both apps:

```bash
pnpm dev
```

Or separately: `pnpm dev:web` / `pnpm dev:api`.

## URLs

- Admin UI: `http://localhost:3000` (template auth + dashboards; ERP: **Droguerie** in the sidebar → `/dashboard/erp`)
- API: `http://localhost:4000/api/v1/health`

## Reports

SQL starters for analytics live in `docs/reports.sql` (adjust table names as the Prisma schema grows).
