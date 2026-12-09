# Peakgear mobile (`apps/mobile`)

Expo SDK 58, Expo Router, TypeScript. App chạy trên Android Emulator cho EC402.

- Backend: `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, mặc định `http://10.0.2.2:9000`. Không hardcode `localhost`.
- Mọi request `/store/*` gửi `x-publishable-api-key` qua `@medusajs/js-sdk` trong `src/lib/medusa.ts`.
- Tiền tệ `vnd`, số nguyên, không nhân 100.
- SQLite (`src/lib/db.native.ts`): bảng `product_cache`. Giữ danh mục, combo, mã giỏ của phiên, và snapshot theo khách: dòng giỏ, đơn, hồ sơ và một địa chỉ mặc định. Giỏ mở lấy theo khách đang đăng nhập qua `GET /store/customers/me/cart`. Mất mạng thì chỉ đọc snapshot. Thêm giỏ, sửa giỏ, đặt hàng, hủy đơn, mở thanh toán giả lập và sửa hồ sơ cần server. Không có checklist Gear-Finder. File `db.ts` là no-op cho web.
- Route chỉ nằm trong `src/app/`. UI màn hình nằm trong `src/screens/`.
- JWT khách hàng lưu bằng `expo-secure-store`, không dùng AsyncStorage và không ghi vào SQLite.

## Máy ảo

Cách nhanh: `npm run mobile:android` từ thư mục gốc. Một lệnh bật Metro và AVD Pixel 7.

Mở Android Studio bằng `npm run mobile:studio` từ thư mục gốc repo, rồi chạy AVD **Pixel 7** trong Device Manager. Emulator nằm trong tool window của Android Studio (`launchInToolWindow`). Chỉ bấm `a` trong Expo sau khi `adb devices` đã thấy máy ảo. Không gọi `emulator.exe` trực tiếp.
