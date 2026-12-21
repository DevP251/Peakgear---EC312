# Peakgear

Hệ thống thương mại điện tử **headless** chuyên thiết bị trekking, leo núi và cắm trại (balo, lều, giày, trang phục, bếp và dụng cụ sinh tồn). Cùng một lõi backend và một cơ sở dữ liệu phục vụ đồng thời hai đồ án:

- **EC312 — Thiết kế hệ thống thương mại điện tử:** Web Storefront (Next.js) và Admin Dashboard.
- **EC402 — Phát triển ứng dụng thương mại điện tử di động:** ứng dụng Android (React Native / Expo), ưu tiên dùng được khi mất mạng.

Hai luồng bán kèm, tách nhau:

- **Smart Gear-Finder** — quiz trên storefront. Server Next tải catalog một lần bằng `GET /store/products`, rồi trình duyệt lọc, không gọi lại Medusa. Kết quả có tab sản phẩm lẻ và tab một bundle. Bundle gồm mọi nhóm còn sản phẩm, chỉ tạo khi có từ 3 nhóm trở lên. Server giảm 10% trên đúng các dòng của bộ này. Mức giảm không phải mã khách gõ được.
- **Combo cố định** — một sản phẩm với giá bán cố định, có trên trang chủ, trang sản phẩm và `/bundles/[handle]`. Trong giỏ là một dòng. Mã giảm giá công khai áp lên combo như sản phẩm thường khi combo đủ điều kiện của mã.

Thị trường vận hành là Việt Nam, đơn vị tiền tệ `VND`. Đặc tả nghiệp vụ nằm ở [`docs/PROJECT_SPEC.md`](docs/PROJECT_SPEC.md). Kiến trúc riêng của từng client nằm ở [`docs/web.md`](docs/web.md) và [`docs/mobile.md`](docs/mobile.md).

## Kiến trúc hệ thống

Web, mobile và Admin cùng gọi REST API của MedusaJS v2. Gear-Finder lọc danh sách sản phẩm trên trình duyệt hoặc trên app. Thêm bundle từ kết quả lọc gọi `POST /store/carts/:id/bundles`: server lưu từng sản phẩm và giảm 10% không công khai trên các dòng của bộ. Combo cố định là một sản phẩm giá cố định; mã giảm công khai đi qua promotion của Medusa. Tồn kho, đơn hàng và người dùng nằm trên PostgreSQL (Supabase). Ảnh sản phẩm nằm trên Cloudinary. Ứng dụng di động dùng SQLite để xem lại danh mục, combo, dòng giỏ, đơn, hồ sơ và một địa chỉ mặc định đã tải. Thêm giỏ, sửa giỏ, đặt hàng, hủy đơn, mở thanh toán giả lập và sửa hồ sơ cần mạng. Không có checklist Gear-Finder và không có thông báo đẩy.

```mermaid
flowchart LR
  subgraph clients [Clients]
    Web["Web Storefront<br/>Next.js"]
    Finder["Gear-Finder filter<br/>on the client"]
    Mobile["Mobile App<br/>React Native / Expo + SQLite"]
    Admin["Admin Dashboard"]
  end

  subgraph core [Core Backend — MedusaJS v2]
    API["Store API<br/>products and carts"]
    BundleAdd["POST /store/carts/:id/bundles<br/>private 10% on finder bundle"]
    Combo["Fixed-price combo product<br/>public promo codes"]
  end

  subgraph infra [Infrastructure]
    DB[("Supabase<br/>PostgreSQL")]
    Media[("Cloudinary<br/>Media Storage")]
  end

  Web --> Finder
  Finder --> API
  Web --> BundleAdd
  Web --> Combo
  Combo --> API
  Mobile --> API
  Admin --> API
  API --> DB
  BundleAdd --> DB
  API --> Media
```

## Cấu trúc thư mục

Monorepo dùng npm workspaces và Turborepo. Cây dưới đây là những thư mục đang có trong repo (bỏ `node_modules`, `.next` và file môi trường).

```text
Peakgear---EC312/
├── apps/
│   ├── backend/                      # MedusaJS v2 — API, Admin, module, workflow
│   │   ├── medusa-config.ts          # Cấu hình DB, CORS, JWT
│   │   ├── .env.template             # Mẫu biến môi trường backend
│   │   ├── integration-tests/        # Test tích hợp HTTP và module
│   │   └── src/
│   │       ├── api/                  # Route tùy biến: /store/*, /admin/*
│   │       ├── admin/                # Tùy biến giao diện Admin
│   │       ├── modules/              # Custom module (chưa dùng cho Gear-Finder hay Bundle)
│   │       ├── workflows/            # Luồng ghi dữ liệu (createWorkflow)
│   │       ├── subscribers/          # Sự kiện auth, ví dụ in link đặt lại mật khẩu
│   │       ├── jobs/                 # Tác vụ chạy theo lịch
│   │       ├── links/                # Liên kết giữa các module
│   │       ├── lib/                  # Hàm dùng chung
│   │       ├── scripts/              # Script seed dữ liệu
│   │       ├── search/               # Truy vấn sản phẩm / giá
│   │       └── migration-scripts/    # Script dữ liệu vùng, chính sách cửa hàng
│   ├── storefront/                   # Next.js 15 App Router — Web Storefront (EC312)
│   │   └── src/
│   │       ├── app/                  # Trang: home, collections, products, cart,
│   │       │                         # checkout, gear-finder, bundles, policies
│   │       ├── components/           # UI: layout, product, cart, finder, bundle
│   │       ├── lib/api/              # storeApi: Medusa và hàm lọc, giỏ, quiz
│   │       ├── mocks/catalog.json    # Nguồn seed; storefront không import
│   │       ├── config/               # Nội dung tĩnh (chính sách)
│   │       └── types/                # Kiểu dùng chung của storefront
│   └── mobile/                       # Expo SDK 58 (EC402): tab, Medusa client, SQLite
├── docs/
│   └── PROJECT_SPEC.md               # Đặc tả nghiệp vụ và hai module mở rộng
├── .github/workflows/                # Workflow cập nhật phiên bản Medusa
├── package.json                      # Workspace gốc và script turbo
├── turbo.json                        # Pipeline build / dev / lint / test
└── README.md
```

`apps/backend/src/modules` chỉ còn README khung: không có custom module. Workflow đang chạy gồm thêm bộ Gear-Finder, gắn lại adjustment `finder-bundle`, tạo và sửa combo, hủy đơn, thanh toán giả lập, đổi mật khẩu và lấy giỏ theo khách. Subscriber hiện có chỉ in link đặt lại mật khẩu. `jobs` và `links` vẫn là khung, chưa có tác vụ hay link riêng. Gear-Finder lọc trên client. Route `POST /store/carts/:id/bundles` đã ghi từng dòng và adjustment 10%. Combo cố định là sản phẩm Medusa, tạo và sửa qua Admin `/admin/combos`. Không có thông báo đẩy. Storefront và app đọc Store API. `apps/storefront/src/mocks/catalog.json` còn lại để script seed danh mục và combo đọc. Storefront và app không import file này lúc chạy.

## Công nghệ sử dụng

| Lớp | Công nghệ |
| --- | --- |
| Backend | MedusaJS v2 (`@medusajs/medusa` 2.22), Node.js ≥ 22.23, TypeScript, Turborepo, npm workspaces |
| Frontend Web | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| Mobile App | React Native, Expo, `expo-sqlite` (danh mục, combo và snapshot giỏ, đơn, hồ sơ khi mất mạng) |
| Database / Cloud | Supabase (PostgreSQL), Cloudinary (ảnh sản phẩm) |

## Cài đặt và chạy dự án

Yêu cầu: Node.js ≥ 22.23 và npm ≥ 10.

### 1. Lấy mã nguồn và cài dependency

```bash
git clone https://github.com/DevP251/Peakgear---EC312.git
cd Peakgear---EC312
npm install
```

`npm install` ở thư mục gốc cài luôn dependency của `apps/backend`, `apps/storefront` và `apps/mobile`.

### 2. Biến môi trường

Backend — copy mẫu rồi điền chuỗi kết nối Supabase và tài khoản Cloudinary của nhóm:

```bash
cd apps/backend
copy .env.template .env
```

Nội dung tối thiểu của `apps/backend/.env` (giữ nguyên một dòng, không bọc markdown):

```env
STORE_CORS=http://localhost:8000
ADMIN_CORS=http://localhost:5173,http://localhost:9000
AUTH_CORS=http://localhost:3000,http://localhost:8000,http://localhost:5173,http://localhost:9000
JWT_SECRET=supersecret
COOKIE_SECRET=supersecret
DATABASE_URL=postgresql://postgres.PROJECT_REF:PASSWORD@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres
CLOUDINARY_CLOUD_NAME=ten_cloud
CLOUDINARY_API_KEY=api_key
CLOUDINARY_API_SECRET=api_secret
```

`PROJECT_REF` và `PASSWORD` lấy từ Supabase (Connection string, pooler vùng `ap-southeast-1`). Ba biến `CLOUDINARY_*` lấy từ Cloudinary Dashboard. Mail gửi bằng Gmail SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` là app password, `SMTP_FROM`. Đăng nhập Google trên web cần `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` (local: `http://localhost:3000/account/google/callback`). Không commit file `.env`.

Storefront — tạo `apps/storefront/.env.local`:

```env
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_chuoi_ma_lay_tu_admin
```

Publishable API key tạo trong Admin tại **Settings → Publishable API Keys**, rồi dán vào biến trên. Mọi request Store API phải gửi header `x-publishable-api-key`.

Mobile — copy mẫu rồi dán cùng publishable key:

```bash
cd apps/mobile
copy .env.example .env
```

```env
EXPO_PUBLIC_MEDUSA_BACKEND_URL=http://10.0.2.2:9000
EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_chuoi_ma_lay_tu_admin
```

`10.0.2.2` là localhost của máy host khi app chạy trên Android Emulator. Máy Android thật dùng IP LAN của máy đang chạy backend, không dùng `localhost`.

### 3. Khởi động

Từ thư mục gốc của repo:

```bash
npm run dev
```

Turborepo chạy song song backend và storefront.

| Dịch vụ | Địa chỉ |
| --- | --- |
| Admin Dashboard | http://localhost:9000/app. Mặc định mở Dashboard; có Combo, widget hoàn tiền và xóa đơn đã hủy |
| Backend API | http://localhost:9000 |
| Web Storefront | http://localhost:8000 |

Script `dev` của storefront hiện là `next dev` (cổng mặc định **3000**). `STORE_CORS` của backend lại mở **8000**. Để storefront đúng địa chỉ trong bảng, chạy riêng:

```bash
cd apps/storefront
npx next dev --turbopack --port 8000
```

Backend một mình: `npm run backend:dev` từ thư mục gốc (http://localhost:9000).

App mobile, một lệnh: `npm run mobile:android` (Metro và máy ảo Pixel 7). Muốn máy ảo nằm trong Android Studio thì `npm run mobile:studio`, bấm Run ở Pixel 7, rồi `npm run mobile:dev` và bấm `a`. `npm run dev` không khởi động Expo.

Tài khoản Admin tạo lần đầu bằng CLI của Medusa trong `apps/backend` (email và mật khẩu do từng máy tự đặt, không lưu trong repo):

```bash
npx medusa user -e admin@peakgear.com -p your-password
```

## Quy ước làm việc với Git

`main` là nhánh ổn định dùng để demo và nộp bài. Không commit thẳng lên `main`.

1. Cập nhật `main`, rồi tạo nhánh theo tính năng: `feat/gear-finder`, `feat/smart-bundles`, `feat/storefront-cart`.
2. Mỗi nhánh chỉ chứa một việc. Mở pull request về `main` khi đã chạy được trên máy.
3. Không đưa `.env`, `.env.local`, khóa API hay chuỗi kết nối database vào commit.

Sửa lỗi dùng tiền tố `fix/`, việc tài liệu dùng `docs/`.
