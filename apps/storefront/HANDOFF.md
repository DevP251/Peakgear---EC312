# PeakGear Storefront – Technical Handoff Document

> **Version:** 1.2 · **Date:** 2026-12-06  
> **FE Status:** Phase P3 complete (Customer Auth, 6-Module Admin Portal, 5-Step Checkout, E2E Order Sync) — 0 TypeScript errors, 0 ESLint warnings  
> **Audience:** Backend Team (MedusaJS v2) · Product Owner (PO)

---

## 1. Installation & Running

### Prerequisites
- Node.js ≥ 20.x
- npm ≥ 10.x

### Steps

```bash
# 1. Clone / navigate to project
cd peakgear-storefront

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env.local
# Edit .env.local with actual values (see section below)

# 4. Dev server (Turbopack)
npm run dev
# Opens at http://localhost:3000

# 5. Production build (run before every demo/deployment)
npm run build

# 6. Type check only (CI-safe)
npx tsc --noEmit
```

### Environment Variables (`.env.local`)

```env
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_test_peakgear_storefront_replace_me
NEXT_PUBLIC_USE_MOCK_DATA=true
NEXT_PUBLIC_SITE_NAME=PeakGear
NEXT_PUBLIC_SITE_URL=https://peakgear.vn
```

> [!IMPORTANT]
> While `NEXT_PUBLIC_USE_MOCK_DATA=true`, the app runs entirely on `src/lib/api/mock-adapter.ts`
> and does **not** make any real HTTP calls. Set to `false` only after the BE endpoints are deployed.

---

## 2. Architecture Overview

```
Browser
  │
  └── Next.js App Router (src/app/)
        │
        ├── Page Components (Server Components where possible)
        │     └── call storeApi.* (async, await)
        │
        └── Client Components ("use client")
              └── call storeApi.* via useEffect / event handlers
                        │
              ┌─────────┴──────────────────────────────────────────────┐
              │  src/lib/api/index.ts  (Adapter Boundary)              │
              │                                                         │
              │  MOCK_DATA=true  →  mock-adapter.ts (local JSON)       │
              │  MOCK_DATA=false →  client.ts (Medusa v2 HTTP)         │
              └─────────────────────────────────────────────────────────┘
```

**Key invariant:** ALL pricing, discount, stock-check, and weight calculations live exclusively in `mock-adapter.ts` → `previewBundleCustomization()`. UI components **never** compute these values directly.

---

## 3. Source Directory Map

```
src/
├── app/                     Next.js routes (App Router)
│   ├── page.tsx             Homepage
│   ├── collections/[handle] PLP – filter, sort, paginate
│   ├── products/[handle]    PDP – variants, trust signals, bundle CTA
│   ├── gear-finder/         Wizard (config-driven, 6 question types)
│   │   └── results/[id]     Results (2 tabs: products & bundles)
│   ├── bundles/[handle]     Smart Bundle – Near Zero 5-category layout
│   ├── cart/                Cart – BundleCartGroup + standalone items
│   ├── checkout/            NĐ 52/2013 compliant checkout
│   ├── order/confirmed      Post-order confirmation
│   └── policies/[slug]      5 legal policy pages (SSG)
│
├── components/
│   ├── layout/              SiteHeader · Footer · MobileNav · SearchOverlay
│   ├── product/             ProductCard · ProductDetailView · SortSelect · FilterDrawer
│   ├── bundle/              BundleCard · BundleDetailView
│   ├── finder/              GearFinderWizard · FinderResultsView
│   ├── cart/                CartDrawer
│   └── ui/                  ToastContainer
│
├── lib/
│   ├── api/
│   │   ├── index.ts         Re-exports storeApi (mock or live based on env)
│   │   ├── mock-adapter.ts  Full mock with all business logic (single source of truth)
│   │   └── client.ts        MedusaJS v2 HTTP client (ready, awaiting BE)
│   └── cart-context.tsx     Global cart + drawer state (localStorage persistent)
│
├── config/
│   └── site-legal.ts        Company info, VAT rate, freeship threshold, 5 policy documents
│
├── mocks/
│   └── catalog.json         200 cleaned SKUs (Decathlon + FanFan), normalized fields
│
└── types/
    └── storefront.ts        All shared TypeScript interfaces
```

---

## 4. Medusa v2 Store API — Standard Endpoints Used

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/store/products` | Product list (supports `?handle`, `?collection`, `?brand`, `?limit`, `?offset`, `?search`) |
| `GET` | `/store/products?handle={handle}` | Single product by handle |
| `GET` | `/store/collections` | All collections |
| `GET` | `/store/carts/{cart_id}` | Retrieve cart |
| `POST` | `/store/carts` | Create cart |

**Auth header required on all requests:**
```
x-publishable-api-key: {NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY}
```

---

## 5. Proposed Custom Endpoints — Backend Must Implement

The following 5 endpoints are called by the FE's `src/lib/api/client.ts`. They are **not** part of standard Medusa and must be implemented as custom routes or plugins.

### 5.1 `GET /store/gear-finder/config?activity=outdoor`

**Purpose:** Returns the ordered list of Wizard questions (`Q01`–`Q10`) for Smart Gear-Finder v2, including branching rules (`dependsOn`), exclusive options (`exclusive: true`), and compound sub-groups (`Q06`).

**Request:** `GET /store/gear-finder/config?activity=outdoor`

**Response (200):** `FinderQuestion[]` (see Section 10 for full `Q01`–`Q10` schema).

---

### 5.2 `POST /store/gear-finder/preview` *(New — Live Match Telemetry)*

**Purpose:** Lightweight live preview called while the user interacts with `/gear-finder`. Returns exact `matchedCount`, active branch states, `narrowingCondition`, and 1-tap `relaxationSuggestions` when `matchedCount === 0`.

**Request body:** Partial or full `Q01`–`Q10` answers (see Section 10.2.B).

**Response (200):** `FinderPreviewResult` (see Section 10.2.B).

---

### 5.3 `POST /store/gear-finder/recommendations`

**Purpose:** Receives `Q01`–`Q10` answers, applies Cross-group AND spec filtering against `spec_filters`, generates factual Vietnamese `reasonTags` (max 3–4 per product), returns matched products, `groupCounts`, `relaxationSuggestions` (when 0 results), and relevant bundles.

**Request body:**
```json
{
  "gear_groups": ["backpack", "tent"],
  "activity": "trekking",
  "weather": "rain",
  "water_need": "waterproof",
  "max_item_weight": "max_1000",
  "capacity_backpack": "b_exact_20",
  "tent_occupancy": "people_2",
  "audience": "adult",
  "max_item_price": "price_1500000"
}
```

**Response (201):** See Section 10.2.C for exact `FinderRecommendations` JSON contract.

> [!CAUTION]
> **STRICT:** Never include a `% match score` field. FE does not display it and the spec forbids it.

---

### 5.3 `GET /store/bundles/{handle}`

**Purpose:** Retrieve a single bundle by handle (slug), including all components with alternativeProducts pre-populated.

**Response (200):**
```json
{
  "id": "bundle-001",
  "handle": "goi-trekking-cuoi-tuan-sieu-nhe",
  "title": "Gói Trekking Cuối Tuần Siêu Nhẹ",
  "isAvailable": true,
  "tierDiscountRate": 0.15,
  "discountPercent": 15,
  "totalWeightGrams": 4200,
  "totalWeightFormatted": "4.2kg",
  "bundlePrice": 3421500,
  "savingsAmount": 603500,
  "components": [
    {
      "productId": "prod-001",
      "title": "Balo Trekking 50L",
      "required": true,
      "categoryGroup": "pack",
      "groupName": "1. Balo (The Pack)",
      "weightGrams": 1100,
      "price": 1290000,
      "thumbnail": "https://...",
      "stock": 12,
      "alternativeProductIds": ["prod-005", "prod-006"],
      "alternativeProducts": [...]
    }
  ]
}
```

---

### 5.4 `POST /store/bundles/{bundle_id}/preview`

**Purpose:** Live preview — recalculates price, weight, stock, discount tier when user swaps components.

**Request body:**
```json
{
  "components": ["prod-001", "prod-010", "prod-020", "prod-030", "prod-040"]
}
```

**Response (200):** Same shape as `GET /store/bundles/{handle}` above, with updated `bundlePrice`, `savingsAmount`, `tierDiscountRate`, `totalWeightGrams`.

> [!IMPORTANT]
> All tiered discount logic (3 items: 10%, 4 items: 15%, 5+ items: 20%) **must run on the backend**, not in the FE. This is an Adapter Boundary constraint.

---

### 5.5 `POST /store/carts/{cart_id}/bundles`

**Purpose:** Add an entire bundle (all selected components) to a Medusa cart as a grouped line-item unit.

**Request body:**
```json
{
  "bundleId": "bundle-001",
  "components": ["prod-001", "prod-010", "prod-020", "prod-030", "prod-040"],
  "quantity": 1
}
```

**Response (200):** Standard Medusa `Cart` object with bundle line items tagged with metadata `{ bundleId, bundleTitle }`.

---

## 6. Checklist: 8 Points for FE & BE to Align Before Integration

| # | Item | FE Status | Needs BE |
|---|------|-----------|---------|
| 1 | Product handle format (`slug` vs `id`) | Uses `handle` field | Confirm format matches `/store/products?handle=` |
| 2 | Product images URL scheme | Declared in `next.config.ts` remote patterns | Confirm CDN domains |
| 3 | Finder Config endpoint (`GET /store/gear-finder/config`) | Mock ready | Implement endpoint |
| 4 | Finder Recommendations endpoint (`POST /store/gear-finder/recommendations`) | Mock ready | Implement + store session |
| 5 | Bundle endpoints (3 endpoints) | Mock ready | Implement custom routes |
| 6 | Cart `bundleId` metadata tagging | Done in FE cart context | Medusa line-item `metadata` |
| 7 | Stock field: `stock` (number) | FE reads `product.stock` | Confirm field name from `/store/products` |
| 8 | Currency: all prices in VND (integer, no cents) | FE uses `Intl.NumberFormat("vi-VN")` | Confirm Medusa region currency = VND |

---

## 7. Open Questions for PO — Must Decide Before BE Integration (`OPEN-01` to `OPEN-10`)

| ID | Topic | Current FE Behavior | Decision Needed |
|----|-------|---------------------|-----------------|
| `OPEN-01` | **Company legal info** | Placeholder `[Chờ PO cập nhật...]` in `site-legal.ts` | Provide: Company name, MST, address, hotline, email |
| `OPEN-02` | **Hotline number** | Shows `[Chờ PO cập nhật]` in Header & MobileNav | Provide official hotline |
| `OPEN-03` | **BCT notification status** | Badge shows "ĐÃ THÔNG BÁO" | Confirm: Has BCT notification been filed? Link to online registration? |
| `OPEN-04` | **Finder session persistence** | Stored in browser `sessionStorage` | Should recommendations persist across devices? (requires user auth or server-side session) |
| `OPEN-05` | **Bundle "Customizable" vs "Ready-made"** | FE renders both states from `isCustomizable` flag | PO to decide which bundles are locked vs editable by SKU |
| `OPEN-06` | **VAT rate** | Hardcoded `vatRate: 0.08` (8%) in `site-legal.ts` | Confirm current VAT rate applicable to sporting goods |
| `OPEN-07` | **Free shipping threshold** | 500,000 đ (from spec) | Confirm final threshold and whether it applies post-discount or pre-discount |
| `OPEN-08` | **Express shipping fee** | 55,000 đ hardcoded in checkout | Is this dynamic per zone? Who is the carrier? |
| `OPEN-09` | **User authentication** | No auth in P1/P2 | Will wishlist, order history require login? When will auth be integrated? |
| `OPEN-10` | **Review/Rating system** | Intentionally absent (anti-fake rule) | If PO wants reviews, they must come from verified purchases only (not mock stars) |

---

## 8. Phase P2 QA Summary

### 8 UI States — Implementation Status

| State | Implementation |
|-------|---------------|
| **Loading / Skeleton** | Shimmer skeletons in SearchOverlay, GearFinderWizard submit screen, BundleDetailView preview |
| **Empty State** | Cart empty page, Finder results (per-tab), PLP no results with "Reset filter" CTA |
| **Error State** | Checkout form errors (friendly, no stack trace), Finder submit catch block |
| **Out of Stock** | ProductCard badge + disabled button; Bundle component lock + unavailable warning |
| **Variant Required** | PDP requires color/size selection before Add to Cart (button locked) |
| **Double Submit Protection** | Checkout "Place Order" button disabled + spinner during submit; Cart qty buttons have `updatingId` guard |
| **Price/Inventory Changed** | Toast notification system in cart-context; freeship bar updates reactively |
| **Network Lost** | Checkout shows user-friendly error message, form data preserved in React state |

### Accessibility Compliance

- ✅ Semantic HTML (`button`, `a`, `input`, `label`, `nav`, `header`, `footer`, `main`, `section`)
- ✅ `aria-label` on icon-only buttons (cart, mobile menu, quantity controls)
- ✅ `role="dialog" aria-modal="true"` on Modal, MobileNav, SearchOverlay
- ✅ Esc key closes SearchOverlay and MobileNav
- ✅ Focus ring: `*:focus-visible { outline: 2px solid #F97316; outline-offset: 2px; }`
- ✅ `prefers-reduced-motion` respected in `globals.css`
- ✅ Touch targets ≥ 44×44px on all interactive elements
- ✅ `alt` text on all product images

### Anti-Fake Compliance

- ✅ No fake star ratings or review counts anywhere
- ✅ No `% match score` in Finder results (uses concrete `reasonTags`)
- ✅ No fake hotline in Header (pending PO confirmation)
- ✅ All bundle discounts computed in `mock-adapter.ts`
- ✅ Checkout legal checkbox unchecked by default

### Vietnam E-Commerce Legal Compliance

- ✅ 5 policy pages at `/policies/[slug]` with legal citations
- ✅ Checkout: legal checkbox not pre-checked, blocks order if unchecked
- ✅ Price shown inclusive of VAT 8%, shipping shown separately
- ✅ BCT badge in footer
- ✅ Company info placeholders ready for PO to fill

---

## 9. Files for PO Review

| File | Purpose |
|------|---------|
| [`src/config/site-legal.ts`](src/config/site-legal.ts) | Fill in real company legal info |
| [`AGENTS.md`](AGENTS.md) | Design token rules & anti-fake constraints for future devs |
| [`src/mocks/catalog.json`](src/mocks/catalog.json) | 400 SKUs (200 Decathlon synced with `spec_filters` + 200 FanFan) |
| [`.env.example`](.env.example) | Env variables needed for deployment |

---

## 10. Gear-Finder v2 Contract & Supabase Schema Blueprint

> **For Backend & Supabase Team** — Source dataset: `docs/gear-finder/decathlon_leo_nui_specs_chuan_hoa.json` (200 normalized Decathlon parent products, 2,730 normalized `specs` rows) and `docs/gear-finder/PeakGear_Quiz_Loc_Theo_Thuoc_Tinh.pdf` (`Q01`–`Q10` + 4 Golden Tests).

### 10.1 Supabase / PostgreSQL Schema Proposal

Backend can either store `spec_filters` inside Medusa's `product.metadata->'spec_filters'` (JSONB) or in a dedicated indexed table `product_spec_filters` (recommended for clean SQL filtering and cross-group queries):

```sql
create table if not exists public.product_spec_filters (
  product_id text primary key,              -- Medusa product ID or handle/rawSku mapping
  raw_sku text not null unique,             -- Decathlon parent id (e.g. '8606098')
  "group" text not null check ("group" in (
    'backpack', 'footwear', 'clothing', 'wearable_accessory',
    'tent', 'sleeping_bag', 'pole', 'lighting', 'hydration', 'accessory'
  )),
  activity_tags text[] not null default '{}',
  weather_tags text[] not null default '{}',
  rain_levels text[] not null default '{}',
  water_protection text[] not null default '{}',
  surface_tags text[] not null default '{}',
  audience_tags text[] not null default '{}',
  capacity_l numeric(6,2),
  compatible_capacity_l_min numeric(6,2),
  compatible_capacity_l_max numeric(6,2),
  weight_min_g integer,
  weight_max_g integer,
  weight_basis text,
  tent_capacity_people integer,
  sleep_comfort_c numeric(5,2),
  ip_rating text,
  price_vnd integer not null,
  currency text not null default 'VND',
  specs_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- GIN indexes for array containment (@> / &&)
create index idx_psf_activity_tags on public.product_spec_filters using gin (activity_tags);
create index idx_psf_weather_tags on public.product_spec_filters using gin (weather_tags);
create index idx_psf_rain_levels on public.product_spec_filters using gin (rain_levels);
create index idx_psf_water_protection on public.product_spec_filters using gin (water_protection);
create index idx_psf_surface_tags on public.product_spec_filters using gin (surface_tags);
create index idx_psf_audience_tags on public.product_spec_filters using gin (audience_tags);

-- B-tree indexes for scalar / range / group filters
create index idx_psf_group on public.product_spec_filters ("group");
create index idx_psf_capacity_l on public.product_spec_filters (capacity_l) where capacity_l is not null;
create index idx_psf_weight_max_g on public.product_spec_filters (weight_max_g) where weight_max_g is not null;
create index idx_psf_tent_capacity on public.product_spec_filters (tent_capacity_people) where tent_capacity_people is not null;
create index idx_psf_sleep_comfort on public.product_spec_filters (sleep_comfort_c) where sleep_comfort_c is not null;
create index idx_psf_price_vnd on public.product_spec_filters (price_vnd);
```

If storing in Medusa `product.metadata`:
- Put `spec_filters` under `product.metadata.spec_filters` and create a GIN index `(metadata->'spec_filters')` using `jsonb_path_ops`.

### 10.2 Endpoint Contracts

#### A. `GET /store/gear-finder/config?activity=outdoor`

Returns `FinderQuestion[]` (`Q01`–`Q10`). Key schema extensions in `src/types/storefront.ts`:
- `FinderOption.exclusive?: boolean` — used on `Q01` option `any` (`Xem tất cả các nhóm`); selecting `any` clears individual groups, and selecting any group clears `any`.
- `FinderQuestion.dependsOn.operator: 'includesAny'` — shows `Q06` (`backpack | hydration | any`), `Q07` (`tent | any`), `Q08` (`sleeping_bag | any`), `Q09` (`backpack | footwear | clothing | wearable_accessory | any`).
- `FinderQuestion.groups?: FinderQuestionGroup[]` — used on `Q06` (`capacity`) to render `capacity_backpack` and/or `capacity_hydration` independently on the same step.
- `FinderQuestion.technicalNote?: string` — optional technical clarification rendered below options.

#### B. `POST /store/gear-finder/preview` (Live Match Telemetry)

**Request Payload:** Same shape as `/recommendations` (partial answers allowed; missing fields default to `"any"` / `"b_any"` / `"h_any"`).

**Response Payload (`200`):**
```json
{
  "matchedCount": 0,
  "totalSpecCatalogCount": 200,
  "groupCounts": {},
  "activeBranches": {
    "capacity_backpack": false,
    "capacity_hydration": false,
    "tent_occupancy": true,
    "night_temperature": false,
    "audience": false
  },
  "narrowingCondition": {
    "questionId": "tent_occupancy",
    "label": "Q07 Sức chứa lều"
  },
  "relaxationSuggestions": [
    {
      "id": "relax_tent_3p",
      "label": "Chuyển sang Lều từ 3 người",
      "description": "Danh mục hiện có lều tối đa 3 chỗ — phù hợp chia nhóm hoặc ngủ 3 người.",
      "patch": { "tent_occupancy": "people_3" },
      "estimatedCount": 2
    }
  ]
}
```

#### C. `POST /store/gear-finder/recommendations`

**Request Payload:**
```json
{
  "gear_groups": ["backpack", "tent"],
  "activity": "any",
  "weather": "any",
  "water_need": "any",
  "max_item_weight": "any",
  "capacity_backpack": "b_exact_20",
  "capacity_hydration": "h_any",
  "tent_occupancy": "people_2",
  "night_temperature": "any",
  "audience": "any",
  "max_item_price": "price_500000"
}
```

**Cross-Group AND Filtering Rules (Must match `mock-adapter.ts`):**
1. Filter candidate set to products with non-null `spec_filters` (missing required attributes do NOT pass).
2. **Q01 (`gear_groups`):** If non-empty and does not contain `"any"`, require `sf.group IN gear_groups`.
3. **Q02 (`activity`):** If `!= "any"`, require `sf.activity_tags @> ARRAY[activity]`.
4. **Q03 (`weather`):**
   - `dry_fair`: `'dry' = ANY(sf.weather_tags) OR 'fair' = ANY(sf.weather_tags)`
   - `cool_mild`: `'cool' = ANY(sf.weather_tags) OR 'mild' = ANY(sf.weather_tags)`
   - `cold`: `'cold' = ANY(sf.weather_tags)`
   - `rain`: `'rainy' = ANY(sf.weather_tags) OR coalesce(array_length(sf.rain_levels, 1), 0) >= 1`
   - `windy`: `'windy' = ANY(sf.weather_tags)`
5. **Q04 (`water_need`):**
   - `waterproof`: `'waterproof' = ANY(sf.water_protection)`
   - `resistant_only`: `'water_resistant' = ANY(sf.water_protection) AND NOT ('waterproof' = ANY(sf.water_protection))`
   - `not_waterproof`: `'not_waterproof' = ANY(sf.water_protection) AND NOT ('waterproof' = ANY(sf.water_protection))`
6. **Q05 (`max_item_weight`):** `sf.weight_max_g IS NOT NULL AND sf.weight_max_g <= threshold` (`250 | 500 | 1000 | 2000`).
7. **Branched Group-Scoped Filters (do NOT exclude other groups):**
   - **Q06 Backpack (`capacity_backpack`):** Apply ONLY when `sf.group = 'backpack'` (`b_up_to_10`: `<= 10`; `b_10_20`: `> 10 AND <= 20`; `b_21_30`: `21..30`; `b_31_40`: `31..40`; `b_exact_20`: `= 20`).
   - **Q06 Hydration (`capacity_hydration`):** Apply ONLY when `sf.group = 'hydration'` (`h_under_05`: `< 0.5`; `h_05_1`: `>= 0.5 AND < 1`; `h_1_plus`: `>= 1`).
   - **Q07 Tent (`tent_occupancy`):** Apply ONLY when `sf.group = 'tent'` (`sf.tent_capacity_people IS NOT NULL AND sf.tent_capacity_people >= N`).
   - **Q08 Sleeping Bag (`night_temperature`):** Apply ONLY when `sf.group = 'sleeping_bag'` (`comfort_20`: `<= 20`; `comfort_10`: `<= 10`; `comfort_5`: `<= 5`; `below_5`: `< 5`).
   - **Q09 Audience (`audience`):** Apply ONLY when `sf.group IN ('backpack','footwear','clothing','wearable_accessory')` (`male`, `female`, `adult` -> `'adult'|'male'|'female'`, `child`). Shared groups (`tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`) bypass Q09.
8. **Q10 (`max_item_price`):** `currency = 'VND' AND price <= threshold` (`250000 | 500000 | 1000000 | 1500000`).

**Response Payload (`201`):**
```json
{
  "id": "REC-ABC123",
  "appliedAnswers": {
    "gear_groups": ["backpack"],
    "capacity_backpack": "b_exact_20",
    "max_item_price": "price_500000"
  },
  "groupCounts": {
    "backpack": 5
  },
  "relaxationSuggestions": [],
  "summary": {
    "packVolume": "Balo đúng 20 L",
    "totalEstimatedWeightGrams": 470,
    "totalEstimatedWeightFormatted": "440g – 470g",
    "weatherFit": "Mọi điều kiện thời tiết",
    "rationale": "Hệ thống đã đối chiếu...",
    "matchedCount": 5,
    "appliedGroups": ["Balo và ba lô nhỏ"],
    "userChoices": [
      {
        "label": "Nhóm",
        "valueText": "Balo và ba lô nhỏ",
        "questionId": "gear_groups",
        "removableKey": "gear_groups",
        "removeValue": "backpack"
      }
    ]
  },
  "products": [
    {
      "slotId": "dec-8977165",
      "slotName": "Balo và ba lô nhỏ",
      "group": "backpack",
      "product": { "...": "Full Product DTO" },
      "reasons": ["Đúng dung tích 20L", "Trọng lượng 440g", "Phù hợp giá ≤ 500.000đ"],
      "reasonTags": ["Đúng dung tích 20L", "Trọng lượng 440g", "Phù hợp giá ≤ 500.000đ"],
      "reasonText": "Đạt tiêu chuẩn lọc nhóm Balo và ba lô nhỏ: ..."
    }
  ],
  "bundles": []
}
```

### 10.3 Seed & Golden Verification Reference

- **Seed source file:** `docs/gear-finder/decathlon_leo_nui_specs_chuan_hoa.json` (cleaned: 0 `"NO_URL"`, cleaned `sizes[]`, 200 items).
- **QA & Sync Log:** `docs/gear-finder/GEAR_FINDER_QA_AND_SYNC.md`
- **8 Mandatory Verification Cases:** See `docs/gear-finder/GEAR_FINDER_QA_AND_SYNC.md` Section 3.

---

## 11. Authentication, Customer Account, 5-Step Checkout & Admin Operations Contracts (MedusaJS v2)

### 11.1 Security-First Frontend Session Invariant

- **Zero Client Password Persistence:** The storefront NEVER writes `password`, `passwordHash`, `currentPassword`, or `newPassword` to `localStorage`, `sessionStorage`, `document.cookie`, URL query parameters, `console.log`, or React global stores.
- **`SafeUserSession` DTO** (`peakgear-auth-session-v1` in mock mode; Bearer JWT / HTTP-only session cookie in MedusaJS v2 live mode):
  ```json
  {
    "id": "cust-demo-01",
    "email": "khachhang@peakgear.vn",
    "fullName": "Nguyễn Minh Quân",
    "phone": "0901234567",
    "role": "customer",
    "createdAt": "2026-01-15T08:00:00.000Z",
    "sessionToken": "pg_tok_...",
    "defaultAddress": {
      "address": "125 Lê Lợi, Phường Bến Thành",
      "ward": "Phường Bến Thành",
      "district": "Quận 1",
      "province": "TP. Hồ Chí Minh"
    }
  }
  ```
- **Role-Based Access Control (RBAC):**
  - `role === 'customer'`: Allowed on `/account/*` and `/checkout`. Blocked from `/admin/login` (`"Tài khoản khách hàng không có quyền truy cập hệ thống quản trị."`) and rendered with `403 — Không Có Quyền Truy Cập` on `/admin/*`, plus rejected (`FORBIDDEN`) at Adapter level for every Admin mutation/query.
  - `role === 'admin'`: Authenticated via `/admin/login` (`POST /auth/user/emailpass` in MedusaJS v2) and granted access to `/admin`, `/admin/orders`, `/admin/products`, `/admin/bundles-finder`, `/admin/customers`, and `/admin/settings`.

---

### 11.2 Store Customer Auth & Account Endpoints (MedusaJS v2)

#### `POST /auth/customer/emailpass` — Customer Login
- **Request:** `{ "email": "khachhang@peakgear.vn", "password": "<input-only>" }`
- **Response (`200`):** `{ "token": "<jwt>" }`, followed by `GET /store/customers/me` with `Authorization: Bearer <jwt>` + `x-publishable-api-key` to hydrate `SafeUserSession`.

#### `POST /auth/customer/emailpass/register` + `POST /store/customers` — Customer Registration
- **Frontend Validation Rules (enforced in both UI and Adapter):**
  - `email`: Standard email format, case-insensitive uniqueness.
  - `phone`: Vietnam 10-digit mobile regex `^(03|05|07|08|09)\d{8}$`.
  - `password`: Minimum 8 characters, containing both letters and digits (`PasswordInput` strength meter).
  - `agreeTerms`: Must be `true` (unchecked by default per Nghị định 13/2023/NĐ-CP).
- **Medusa Flow:**
  1. `POST /auth/customer/emailpass/register` with `{ email, password }` -> returns registration `{ token }`.
  2. `POST /store/customers` (with Bearer registration token) -> `{ email, first_name, last_name, phone, metadata: { agree_privacy_nd13: true } }`.

#### `GET /store/customers/me` & `POST /store/customers/me` — Customer Profile & Default Address
- **Read (`GET`):** Hydrates `SafeUserSession` (`id`, `email`, `first_name`/`last_name`, `phone`, `addresses[0]`).
- **Update (`POST`):** Updates `fullName`, `phone` (validated against VN 10-digit mobile format), and `defaultAddress` (`address`, `ward`, `district`, `province`).

#### `GET /store/customers/me/orders` & `POST /store/orders/{id}/cancel` — Customer Order History
- **Read (`GET`):** Returns customer orders sorted newest-first, preserving `BundleCartGroup` metadata (`bundleId`, `bundleTitle`, `bundleDiscountRate`) alongside standalone items so `/account` and `/account/orders` render grouped bundle clusters and savings accurately.
- **Cancel (`POST`):** Allowed only while `order.status === 'pending'`; transitions `status` to `'cancelled'` and syncs immediately to `/admin/orders`.

---

### 11.3 5-Step Checkout & Electronic VAT Invoice Contract (`/checkout` -> `/checkout/success`)

- **Steps:** `(1) Thông tin nhận hàng` -> `(2) Phương thức vận chuyển` -> `(3) Thanh toán & Hóa đơn VAT` -> `(4) Rà soát minh bạch & Xác nhận pháp lý (NĐ 52/2013 & NĐ 13/2023)` -> `(5) Đặt hàng thành công (/checkout/success?id=PG-2026-XXXX)`.
- **Shipping Rules (`VND` integer amounts, never multiplied by 100):**
  - `standard`: `0` when post-bundle merchandise subtotal `>= freeshipThresholdVnd` (default `500000`), otherwise `standardShippingFeeVnd` (`30000`).
  - `express`: `expressShippingFeeVnd` (`55000`).
- **Order Creation Payload (`createOrder` / Medusa Cart Completion Metadata):**
  ```json
  {
    "customer": {
      "fullName": "Nguyễn Minh Quân",
      "phone": "0901234567",
      "email": "khachhang@peakgear.vn",
      "address": "125 Lê Lợi",
      "ward": "Phường Bến Thành",
      "district": "Quận 1",
      "province": "TP. Hồ Chí Minh"
    },
    "shippingMethodId": "standard",
    "paymentMethod": "cod",
    "note": "Giao giờ hành chính",
    "vatInvoice": {
      "companyName": "CÔNG TY TNHH OUTDOOR VIỆT NAM",
      "taxId": "0312345678",
      "companyEmail": "ketoan@outdoor.vn",
      "companyAddress": "125 Lê Lợi, Quận 1, TP.HCM"
    },
    "items": [
      {
        "productId": "dec-8977165",
        "variantId": "dec-8977165-default",
        "title": "Balo leo núi Quechua NH Arpenaz 100 20L",
        "variantTitle": "Tiêu chuẩn",
        "quantity": 1,
        "unitPrice": 299000,
        "bundleId": "bundle-trekking-starter",
        "bundleTitle": "Combo Trekking Khởi Đầu",
        "bundleDiscountRate": 0.1
      }
    ]
  }
  ```
  - `vatInvoice.taxId` is validated against Vietnam Tax ID format (`^\d{10}(-\d{3})?$`).

---

### 11.4 Admin Auth & Operations Portal Endpoints (`/admin/*` -> MedusaJS v2 Admin API)

All Admin API calls require `Authorization: Bearer <admin_jwt>` obtained from `POST /auth/user/emailpass` (`role === 'admin'`).

| Storefront Adapter Method | MedusaJS v2 Target Endpoint | Purpose |
| --- | --- | --- |
| `loginAdmin(email, password)` | `POST /auth/user/emailpass` + `GET /admin/users/me` | Authenticate internal Admin user; reject customer credentials |
| `getAdminDashboardMetrics()` | `GET /admin/orders` + `GET /admin/products` (aggregated) | KPI telemetry (Net Revenue, Total/Pending Orders, AOV, Gear-Finder completion rate, Activity breakdown, Low-stock alerts) |
| `getAdminOrders(params)` | `GET /admin/orders?status=...&q=...` | Filter orders by status (`pending`, `confirmed`, `shipping`, `completed`, `cancelled`) and search by Order ID / Phone |
| `updateOrderStatus(orderId, status)` | `POST /admin/orders/{id}` / fulfillment workflows | Transition order status; immediately reflected in Customer `/account/orders` |
| `getAdminProducts(params)` | `GET /admin/products?limit=...&offset=...&q=...` | Paginated catalog with brand, `spec_filters.group`, stock status, and visibility filters |
| `updateProductInventory(productId, patch)` | `POST /admin/products/{id}` + `POST /admin/inventory-items/{id}/location-levels/{loc}` | Live inline update of `price`, `stock`, and `isHidden`; setting `stock = 0` immediately switches Storefront PLP/PDP to `outofstock` |
| `getAdminBundles()` / `toggleBundleStatus()` / `updateBundleConfig()` | `GET /admin/bundles` · `POST /admin/bundles/{id}` (Custom `bundle` module) | Enable/disable Smart Bundles and adjust tier discount (`10%`, `15%`, `20%`) synced with `/bundles` |
| `getAdminCustomers(search)` | `GET /admin/customers?q=...` | Customer directory with order count and total spend (`tabular-nums`) |
| `getSiteSettings()` / `updateSiteSettings(patch)` | Custom `store/metadata` (`POST /admin/stores/{id}`) | Operational thresholds (`freeshipThresholdVnd`, `standardShippingFeeVnd`, `expressShippingFeeVnd`) and legal contact info |

