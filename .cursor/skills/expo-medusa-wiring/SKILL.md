---
name: expo-medusa-wiring
description: Kết nối ứng dụng React Native (Expo) với MedusaJS Store API và cache danh mục bằng Expo SQLite khi mất mạng. Không có thông báo đẩy.
---

# Tiêu chuẩn tích hợp Mobile App với MedusaJS (PeakGear)

Khi phát triển hoặc sửa tính năng trên app React Native (Expo), hãy áp dụng đúng kiến trúc sau:

## 1. Cấu hình API Client & Auth
- Dùng biến môi trường `EXPO_PUBLIC_MEDUSA_BACKEND_URL` và header `x-publishable-api-key` cho mọi request tới `/store/*`.
- Lưu `jwt_token` của khách hàng trong `expo-secure-store`, không lưu trong AsyncStorage thường.
- Tự động đính kèm header `Authorization: Bearer <token>` qua interceptor khi user đã đăng nhập.

## 2. Giỏ hàng và cache khi mất mạng (Expo SQLite)
- Lưu `cart_id` hiện tại vào SQLite. Khi có mạng, gọi `GET /store/carts/:id`; nếu cart đã hoàn tất hoặc hết hạn (404), gọi `POST /store/carts` tạo cart mới.
- Sau mỗi lần tải thành công, ghi snapshot danh mục, combo, dòng giỏ, đơn của khách, hồ sơ và một địa chỉ mặc định. Mất mạng thì chỉ hiện snapshot. Thêm giỏ, sửa số lượng, xóa dòng, đặt hàng, hủy đơn, thanh toán giả lập và sửa hồ sơ không chạy khi không gọi được server.
- Không có checklist Gear-Finder và không lưu kết quả quiz thành bảng riêng. JWT khách để `expo-secure-store`.
- Không có thông báo đẩy, không xin quyền thông báo và không lưu Expo push token.