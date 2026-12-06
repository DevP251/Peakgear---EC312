# Peakgear mobile (`apps/mobile`)

Expo SDK 58, Expo Router, TypeScript. App chạy trên Android Emulator cho EC402.

- Backend: `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, mặc định `http://10.0.2.2:9000`. Không hardcode `localhost`.
- Mọi request `/store/*` gửi `x-publishable-api-key` qua `@medusajs/js-sdk` trong `src/lib/medusa.ts`.
- Tiền tệ `vnd`, số nguyên, không nhân 100.
- SQLite (`src/lib/db.native.ts`): `product_cache` và `gear_checklist`. File `db.ts` là no-op cho web.
- Route chỉ nằm trong `src/app/`. UI màn hình nằm trong `src/screens/`.
- JWT khách hàng, khi làm đăng nhập, lưu bằng `expo-secure-store`, không dùng AsyncStorage.
