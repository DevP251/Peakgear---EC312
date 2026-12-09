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
- SQLite giữ danh mục, combo, mã giỏ của phiên, và snapshot theo `customerId`: dòng giỏ, đơn, hồ sơ và một địa chỉ mặc định. Giỏ mở lấy bằng `GET /store/customers/me/cart`. Không có giỏ thì để trống và ghi snapshot `[]`. Tạo giỏ mới thì `transferCart` ngay, rồi mới thêm dòng. Không gọi `transferCart` trên mã còn trong SQLite lúc đăng nhập. `customer_id` khác khách đang đăng nhập thì bỏ mã đó.
- Mất mạng là một cờ dùng chung, bật khi lời gọi không có status HTTP. Khi đó chỉ đọc snapshot. Thêm giỏ, sửa số lượng, xóa dòng, đặt hàng, hủy đơn, mở thanh toán giả lập và sửa hồ sơ không chạy. Có mạng thì gọi server như web, rồi ghi đè snapshot của đúng khách. 401 hoặc 403 lúc tải phiên khách thì xóa JWT và không đọc snapshot hồ sơ. Lỗi HTTP khi tải giỏ thì giỏ trống, không đọc snapshot và không xóa JWT.
- Không có checklist Gear-Finder và không lưu kết quả quiz thành bảng riêng. JWT khách để `expo-secure-store`.
- Không có thông báo đẩy, không xin quyền thông báo và không lưu Expo push token.