---
name: peakgear-feature-workflow
description: Quy trình phát triển tính năng end-to-end chuẩn cho hệ sinh thái PeakGear (MedusaJS + Next.js + Expo React Native).
---

# Quy trình triển khai Feature chuẩn (PeakGear)

Mọi tính năng khi triển khai phải đi qua đúng 4 giai đoạn sau, không được bỏ bước:

## Giai đoạn 1: Backend & Data (MedusaJS + Supabase)
- Route tùy biến đặt trong `apps/backend/src/api/store/` hoặc `apps/backend/src/api/admin/`, theo đường dẫn lồng nhau đang có, ví dụ `store/carts/[id]/bundles/route.ts`.
- Việc ghi dữ liệu đi qua `createWorkflow` và `createStep` trong `apps/backend/src/workflows/`. Route chỉ chạy workflow.
- Validate body bằng `zod` từ `@medusajs/framework/zod` trong `middlewares.ts` của route đó.
- Tuyệt đối không hardcode secret key; đọc từ `process.env`.
- `product.metadata` thiếu trường thì từ chối bằng lỗi dữ liệu, không để crash 500. Gear-Finder, combo và thanh toán giả lập không thêm custom module.

## Giai đoạn 2: Verification & Testing (Bắt buộc)
- Sau khi viết xong API/Logic, phải kích hoạt skill `test-architect` để viết test tương ứng.
- Chạy test và đảm bảo pass 100% trước khi chuyển sang làm giao diện.

## Giai đoạn 3: Storefront (Next.js) & Mobile (React Native)
- Web gọi API từ `apps/storefront/src/lib/medusa-cart.ts`, `medusa-customer.ts` và `src/lib/api/`. App gọi từ `apps/mobile/src/lib/`. Kiểu trả về khớp response thật, không thêm file `lib/api/<feature>.ts` nếu luồng đã có file trên.
- Luôn xử lý đủ 3 trạng thái UI: `Loading` (Skeleton), `Empty State` (khi không có kết quả phù hợp kèm nút reset), và `Error State`.
- Nút thêm giỏ dùng giỏ mở của khách đang đăng nhập (`GET /store/customers/me/cart`), không dùng một `cart_id` chung cho cả trình duyệt.

## Giai đoạn 4: Review & Tài liệu hóa
- Kiểm tra lại các file đã sửa, xóa `console.log` thừa và code chết.
- Tóm tắt ngắn gọn cách test thủ công trên UI và API cho người dùng kiểm tra.