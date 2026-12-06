---
name: expo-medusa-wiring
description: Kết nối ứng dụng React Native (Expo) với MedusaJS Store API, quản lý giỏ hàng offline với Expo SQLite và tích hợp Expo Push Notifications.
---

# Tiêu chuẩn tích hợp Mobile App với MedusaJS (PeakGear)

Khi phát triển hoặc sửa tính năng trên app React Native (Expo), hãy áp dụng đúng kiến trúc sau:

## 1. Cấu hình API Client & Auth
- Dùng biến môi trường `EXPO_PUBLIC_MEDUSA_BACKEND_URL` và header `x-publishable-api-key` cho mọi request tới `/store/*`.
- Lưu `jwt_token` của khách hàng trong `expo-secure-store`, không lưu trong AsyncStorage thường.
- Tự động đính kèm header `Authorization: Bearer <token>` qua interceptor khi user đã đăng nhập.

## 2. Quản lý Giỏ hàng & Offline Cache (Expo SQLite)
- Lưu `cart_id` hiện tại vào local storage/SQLite. Khi mở app, gọi `GET /store/carts/:id`; nếu cart đã hoàn tất thanh toán hoặc hết hạn (404), tự động gọi `POST /store/carts` tạo cart mới.
- Cache danh sách sản phẩm đã xem và kết quả **Smart Gear Quiz** gần nhất vào **Expo SQLite** để user vẫn xem lại được bộ trang bị gợi ý khi mất mạng (offline mode lúc đi trekking).

## 3. Expo Push Notifications
- Xin quyền thông báo và lấy `ExpoPushToken` ngay sau khi user đăng nhập thành công, gửi lên Medusa custom endpoint (`POST /store/customers/me/push-token`) để lưu vào `customer.metadata.expo_push_token`.
- Xử lý deep linking khi user bấm vào thông báo (ví dụ: thông báo trạng thái đơn hàng điều hướng thẳng tới màn hình `OrderDetailScreen`).