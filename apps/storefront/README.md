# PeakGear Storefront

> **Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Inter font  
> **Data:** MedusaJS v2 Store API. `NEXT_PUBLIC_USE_MOCK_DATA` không còn chuyển sang dữ liệu giả.
> **Phase status:** P0 (Design System) ✅ · P1 (Custom Features) ✅ · P2 (Polish/QA) ✅

---

## Quick Start

```bash
# Install dependencies
npm install

# Copy env template
cp .env.example .env.local
# Edit .env.local: backend URL and publishable key

# Dev server (Turbopack)
npm run dev
# → http://localhost:3000

# Production build check
npm run build

# Type-check only (no emit)
npx tsc --noEmit
```

---

## Directory Structure

```
peakgear-storefront/
├── src/
│   ├── app/                        # Next.js App Router pages
│   │   ├── page.tsx                # Homepage
│   │   ├── collections/[handle]/   # PLP (Product Listing Page)
│   │   ├── products/[handle]/      # PDP (Product Detail Page)
│   │   ├── gear-finder/            # Smart Gear-Finder Wizard
│   │   │   └── results/[id]/       # Finder Results (dedicated route)
│   │   ├── bundles/[handle]/       # Smart Bundle Detail
│   │   ├── cart/                   # Cart Page (BundleCartGroup)
│   │   ├── checkout/               # Checkout (NĐ 52/2013 compliant)
│   │   ├── order/confirmed/        # Post-order confirmation
│   │   └── policies/[slug]/        # 5 Legal Policy pages
│   ├── components/
│   │   ├── layout/                 # SiteHeader, Footer, MobileNav, SearchOverlay
│   │   ├── product/                # ProductCard, ProductDetailView, SortSelect, FilterDrawer
│   │   ├── bundle/                 # BundleCard, BundleDetailView
│   │   ├── finder/                 # GearFinderWizard, FinderResultsView
│   │   ├── cart/                   # CartDrawer
│   │   └── ui/                     # ToastContainer
│   ├── lib/
│   │   ├── api/
│   │   │   ├── index.ts            # storeApi: catalog và combo live, helper lọc còn trong mock
│   │   │   ├── mock-adapter.ts     # Hàm lọc còn lại, không phải nguồn danh mục
│   │   │   └── client.ts           # MedusaJS v2 client
│   │   └── cart-context.tsx        # Giỏ Medusa của khách đang đăng nhập
│   ├── config/
│   │   └── site-legal.ts           # VN e-commerce legal config & 5 policies
│   ├── mocks/
│   │   └── catalog.json            # Không còn là nguồn danh mục
│   └── types/
│       └── storefront.ts           # All shared TypeScript interfaces
├── AGENTS.md                       # Design token rules & anti-fake constraints
├── HANDOFF.md                      # Technical handoff doc for BE team & PO
├── .env.example                    # Env template
└── next.config.ts                  # Remote image patterns
```

---

## Key Design Decisions

| Decision | Detail |
|---|---|
| **Adapter Boundary** | Danh mục, combo, giỏ, đặt hàng và tài khoản đi qua SDK. Giá sau giảm, phí giao và tồn kho lấy từ giỏ Medusa |
| **Two price paths** | Finder bundle: private 10% from 3+ groups, written by `POST /store/carts/:id/bundles` as adjustment `finder-bundle`. `calculateCartTotals` only sums `discountAmount` already on the lines. Fixed combo: one fixed price, no tiered 10/15/20 and no item customization |
| **Anti-fake** | No fake ratings, no `% match` score, no fake phone/address |
| **Legal** | Checkbox not pre-checked, VAT shown, 5 policy pages at `/policies/[slug]` |
| **Accessibility** | Semantic HTML, Esc closes modals, focus rings, `prefers-reduced-motion` |

---

## Environment Variables

See [.env.example](.env.example) for full list. Key vars:

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | `http://localhost:9000` | Medusa v2 BE URL |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | `pk_test_...` | Medusa API key |
| `NEXT_PUBLIC_USE_MOCK_DATA` | không còn tác dụng | Không chuyển storefront sang dữ liệu giả |

---

## Available Routes

| Route | Type | Description |
|---|---|---|
| `/` | Static | Homepage with hero, featured products |
| `/collections/[handle]` | Dynamic SSR | PLP with sidebar filters, pagination |
| `/products/[handle]` | Dynamic SSR | PDP with variants, trust signals, bundle CTA |
| `/gear-finder` | Static | Gear-Finder Wizard (config-driven) |
| `/gear-finder/results/[id]` | Dynamic SSR | Finder Results (2 tabs) |
| `/bundles/[handle]` | Dynamic SSR | Fixed-price combo, no customizer |
| `/cart` | Static client | Cart with BundleCartGroup |
| `/checkout` | Static client | Checkout (legal compliant) |
| `/checkout/success` | Client | Xác nhận đơn. Checkout mở trang này |
| `/order/confirmed` | Client | Cùng view với `/checkout/success` |
| `/policies/[slug]` | Static SSG | 5 legal policy pages |

---

Danh mục, combo, giỏ, đặt hàng và tài khoản luôn đi qua Medusa. Hợp đồng route nằm trong [HANDOFF.md](HANDOFF.md).

---

## For further technical details, see [HANDOFF.md](HANDOFF.md)
