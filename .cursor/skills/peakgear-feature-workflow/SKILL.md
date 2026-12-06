---
name: peakgear-feature-workflow
description: Quy trình phát triển tính năng end-to-end chuẩn cho hệ sinh thái PeakGear (MedusaJS + Next.js + Expo React Native).
---

# Quy trình triển khai Feature chuẩn (PeakGear)

Mọi tính năng khi triển khai phải đi qua đúng 4 giai đoạn sau, không được bỏ bước:

## Giai đoạn 1: Backend & Data (MedusaJS + Supabase)
- Mọi custom store route đặt tại `src/api/store/<feature-name>/route.ts`.
- Validate input đầu vào bằng `zod` trước khi xử lý.
- Tuyệt đối không hardcode secret key; đọc từ `process.env`.
- Xử lý graceful fallback nếu `product.metadata` bị thiếu trường (không để crash 500).

## Giai đoạn 2: Verification & Testing (Bắt buộc)
- Sau khi viết xong API/Logic, phải kích hoạt skill `test-architect` để viết test tương ứng.
- Chạy test và đảm bảo pass 100% trước khi chuyển sang làm giao diện.

## Giai đoạn 3: Storefront (Next.js) & Mobile (React Native)
- Tách biệt logic gọi API vào `lib/api/<feature>.ts` và định nghĩa TypeScript interface rõ ràng khớp với Response Contract.
- Luôn xử lý đủ 3 trạng thái UI: `Loading` (Skeleton), `Empty State` (khi không có kết quả phù hợp kèm nút reset), và `Error State`.
- Đảm bảo nút "Thêm vào giỏ" đồng bộ đúng với `cart_id` hiện tại của MedusaJS.

## Giai đoạn 4: Review & Tài liệu hóa
- Kiểm tra lại các file đã sửa, xóa `console.log` thừa và code chết.
- Tóm tắt ngắn gọn cách test thủ công trên UI và API cho người dùng kiểm tra.