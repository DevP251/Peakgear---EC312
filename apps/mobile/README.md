# Peakgear mobile

Expo SDK 58, Expo Router, TypeScript. Chạy trên Android Emulator và gọi Medusa Store API.

## Chạy

Từ thư mục gốc của repo, sau khi backend đang nghe cổng 9000:

```bash
copy apps\mobile\.env.example apps\mobile\.env
npm run mobile:dev
```

Trong terminal Expo, bấm `a` để mở Android Emulator. URL backend mặc định là `http://10.0.2.2:9000` (localhost của máy host nhìn từ emulator).

Điền `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY` bằng publishable key trong Medusa Admin. Trên màn Trang chủ, nút **Kiểm tra kết nối** gọi `GET /store/products`.

## Cấu trúc

- `src/app/` — route
- `src/screens/` — nội dung từng màn
- `src/lib/medusa.ts` — client Store API
- `src/lib/db.native.ts` — SQLite: cache sản phẩm và checklist Gear-Finder
