---
name: storefront-medusa-wiring
description: Giữ Next.js Storefront nối MedusaJS v2 Store API cho sản phẩm, combo, giỏ, đặt hàng và tài khoản. Kích hoạt khi sửa giao diện frontend, nối API hoặc xử lý giỏ hàng.
---

# Nối Next.js Storefront với MedusaJS

Danh mục, combo, giỏ, đặt hàng và tài khoản đã đi qua `@medusajs/js-sdk`. `NEXT_PUBLIC_USE_MOCK_DATA` không còn chuyển sang dữ liệu giả. `catalog.json` chỉ để script seed đọc. Khi sửa trang hoặc component, giữ các quy tắc sau:

## 1. Kiểm tra Medusa SDK / Fetch Client
- Đảm bảo sử dụng `@medusajs/js-sdk` (hoặc hàm wrapper `fetch` chuẩn) trỏ tới `process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"`.
- Luôn truyền `publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.

## 2. Ánh xạ sản phẩm Medusa
`GET /store/products` được map trong `src/lib/api/map-medusa-product.ts` và `live-combos.ts`:
- **Tên & Đường dẫn:** `product.title`, `product.handle`.
- **Hình ảnh:** `product.thumbnail` (fallback về ảnh placeholder nếu null) và `product.images`.
- **Giá tiền (Quan trọng):** Trong Medusa v2, giá nằm ở biến thể (`variants[0].calculated_price.calculated_amount`). Số này đã là `vnd` nguyên, không nhân 100 và không chia 100. Format:
  `new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(amount)`
- **Thông số kỹ thuật:** Đọc từ `product.metadata`. Nhóm trang bị là `gear_group`. Bộ lọc quiz đọc `spec_filters` khi `has_spec_filters` là true. Thương hiệu là `brand`. Combo có `kind = "combo"` và thành phần trong `components`. Không có `gear_type`, `terrain`, `weather` hay `weight_kg` ở tầng metadata gốc.

## 3. Luồng Giỏ hàng (Cart Flow)
- Giỏ mở của khách lấy bằng `GET /store/customers/me/cart`. Id trong `localStorage` chỉ nhớ giỏ của phiên hiện tại.
- Đổi tài khoản thì xóa id đó rồi tải giỏ của khách mới. Không gọi `transferCart` trên id còn sót lúc đăng nhập.
- Tạo giỏ vùng Việt Nam thì gọi `transferCart` ngay. Checkout gọi lại.
- Thêm món lẻ hoặc combo gọi `sdk.store.cart.createLineItem(cartId, { variant_id, quantity })` sau khi đã có JWT và giỏ của khách đang đăng nhập. Bộ Gear-Finder gọi `POST /store/carts/:id/bundles`, không đi qua `createLineItem`. Chưa đăng nhập thì mở `/account/login` và giỏ không tăng.