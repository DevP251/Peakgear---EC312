# Peakgear mobile

Expo SDK 58, Expo Router, TypeScript. Chạy trên Android Emulator và gọi Medusa Store API.

## Chạy

Cách nhanh, một lệnh, không cần mở Android Studio:

```bash
npm run mobile:android
```

Lệnh này bật Metro và mở AVD Pixel 7, rồi gắn Expo Go. Expo mặc định lấy máy ảo đứng đầu danh sách (`Medium_Phone_API_37.0`), nên script chỉ định Pixel 7.

Muốn điện thoại nằm trong cửa sổ Android Studio thì làm các bước dưới.

Từ thư mục gốc của repo:

```bash
copy apps\mobile\.env.example apps\mobile\.env
npm run mobile:studio
```

Trong Android Studio, mở Device Manager và bấm Run ở **Pixel 7**. Đợi màn hình chính của máy ảo. Backend cần nghe cổng 9000 nếu muốn thử nút kết nối.

```bash
npm run mobile:dev
```

Trong terminal Expo, bấm `a` khi Pixel 7 đã có trong `adb devices`. Expo Go gắn vào máy ảo đang chạy, không tự bật một máy ảo mới. URL backend mặc định là `http://10.0.2.2:9000` (localhost của máy host nhìn từ emulator).

Điền `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY` bằng publishable key trong Medusa Admin. Với Docker local, đặt API `http://10.0.2.2:8081` và web `http://10.0.2.2:8080` cùng publishable key của Docker. Web phải chạy để trao đổi phiên Google; Google và SePay cần cấu hình tương ứng trên backend. Trang chủ kéo danh mục bằng `GET /store/products` khi mở và khi kéo để tải lại. Không có nút kiểm tra kết nối riêng.

## Cấu trúc

- `src/app/` — route
- `src/screens/` — nội dung từng màn
- `src/lib/medusa.ts` — client Store API
- `src/lib/db.native.ts` — SQLite: danh mục, combo, mã giỏ của phiên, và snapshot theo khách (dòng giỏ, đơn, hồ sơ, một địa chỉ mặc định). Mất mạng thì chỉ đọc snapshot.
- `src/screens/` — trang chủ, danh mục, sản phẩm, combo, quiz Gear-Finder, giỏ, đặt hàng, xác nhận đơn, đơn hàng, tài khoản, hồ sơ và đổi mật khẩu.
