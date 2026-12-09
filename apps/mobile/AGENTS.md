# Peakgear mobile (`apps/mobile`)

Expo SDK 58, Expo Router, TypeScript. App chạy trên Android Emulator cho EC402.

- Backend: `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, mặc định `http://10.0.2.2:9000`. Không hardcode `localhost`.
- Mọi request `/store/*` gửi `x-publishable-api-key` qua `@medusajs/js-sdk` trong `src/lib/medusa.ts`.
- Tiền tệ `vnd`, số nguyên, không nhân 100.
- SQLite (`src/lib/db.native.ts`): bảng `product_cache`. Hiện đang giữ danh mục, combo và `cart_id`. Việc còn lại trong `docs/PLAN.md`: thêm snapshot dòng giỏ, đơn và hồ sơ để xem khi mất mạng. Sửa giỏ, đặt hàng và sửa hồ sơ cần server. Không có checklist Gear-Finder. File `db.ts` là no-op cho web.
- Route chỉ nằm trong `src/app/`. UI màn hình nằm trong `src/screens/`.
- JWT khách hàng, khi làm đăng nhập, lưu bằng `expo-secure-store`, không dùng AsyncStorage.

## Máy ảo

Cách nhanh: `npm run mobile:android` từ thư mục gốc. Một lệnh bật Metro và AVD Pixel 7.

Mở Android Studio bằng `npm run mobile:studio` từ thư mục gốc repo, rồi chạy AVD **Pixel 7** trong Device Manager. Emulator nằm trong tool window của Android Studio (`launchInToolWindow`). Chỉ bấm `a` trong Expo sau khi `adb devices` đã thấy máy ảo. Không gọi `emulator.exe` trực tiếp.
