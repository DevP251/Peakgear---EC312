# Peakgear — Checklist

Tiền `vnd` là số nguyên. Admin dùng Medusa Admin. Storefront giữ đăng nhập khách, không có cổng admin.

## Hôm qua, 5/12/2026

- [x] Chốt Gear-Finder lọc trên client, bộ từ ít nhất 3 nhóm, giảm 10% không công khai
- [x] Chốt combo là một sản phẩm giá cố định, áp mã giảm như hàng thường
- [x] Cập nhật đặc tả và đồng bộ storefront theo bản đã chốt
- [x] Cấu hình cửa hàng Medusa: Việt Nam, `vnd`, giao tiêu chuẩn 35.000 đ, giao cồng kềnh 55.000 đ
- [x] Đồng bộ thuộc tính 400 sản phẩm Decathlon và FanFan để vừa lọc vừa chia nhóm
- [x] Đưa ảnh lên Cloudinary và seed 400 sản phẩm
- [x] Storefront lấy danh mục từ Store API
- [x] `POST /store/carts/:id/bundles`: mỗi món một dòng, giảm 10% bằng adjustment `finder-bundle`
- [x] Mỗi nhóm mặc định món còn hàng, giá cao nhất
- [x] Xóa cả bộ finder bằng từng lần xóa dòng
- [x] Admin tạo và sửa combo từ sản phẩm có sẵn, trừ tồn từng món thành phần
- [x] Seed bốn combo: Day-Hike, Trekking, Chinh Phục, Cắm Trại. Combo không vào Gear-Finder
- [x] Chạy lại kiểm tra từ storefront tới admin

## Hôm nay, 6/12/2026

- [x] Hoãn checkout Medusa vì trang checkout trên GitHub đã được viết lại
- [x] Vẽ khung app trên HTML rồi đưa vào mobile: header, tìm kiếm, 5 tab, Gear-Finder nổi giữa
- [x] Tab Đơn hàng và Tài khoản chỉ là ô trống
- [x] Cache sản phẩm SQLite, đọc cache trước, tải lại khi có mạng
- [x] Trang chủ, danh mục, chi tiết sản phẩm, chi tiết combo
- [x] Quiz Gear-Finder lọc trên máy, bộ từ 3 nhóm
- [x] Giỏ từ header: món lẻ, bộ finder, combo một dòng không giảm 10%
- [x] Xem trên máy ảo Android, có mạng và mất mạng sau khi đã cache
- [x] Kéo auth và checkout của frontend về, giữ giá và giảm giá từ Medusa
- [x] Bỏ menu admin trên storefront. Đăng nhập, đăng ký, hồ sơ và lịch sử đơn của khách vẫn còn
- [x] Đối chiếu sau khi kéo về: combo và bộ finder không bị gãy. Checkout vẫn tạo đơn giả trên trình duyệt

## Chưa làm

### 1. Checkout web thành đơn Medusa

- [x] Giao tiêu chuẩn 0 đ khi tổng hàng sau giảm finder đạt 500.000 đ. Giao cồng kềnh vẫn 55.000 đ
- [x] Đổi nhãn "Giao hỏa tốc" trên form thành "Giao hàng cồng kềnh"
- [x] Đặt hàng thật: địa chỉ Việt Nam, gắn cách giao, thanh toán `pp_system_default`, hoàn tất giỏ
- [x] Ghi cách trả tiền khách chọn vào metadata đơn, admin xem được
- [x] Trang xác nhận hiện mã đơn Medusa, dòng hàng, phí giao và tổng
- [x] Combo vẫn một dòng. Giảm 10% chỉ trên dòng `finder-bundle`. VAT không cộng thêm
- [x] Thử rồi hủy: món lẻ dưới 500.000 đ, combo, bộ finder, đơn đủ freeship, đơn giao cồng kềnh

### 2. Tài khoản khách nối Medusa

Đăng ký, đăng nhập, hồ sơ, một địa chỉ mặc định và lịch sử đơn dùng Medusa. Checkout bắt buộc đăng nhập.

- [x] Đăng ký và đăng nhập khách bằng Medusa Auth
- [x] Hồ sơ và sổ địa chỉ đọc từ khách Medusa
- [x] Lịch sử đơn lấy từ đơn Medusa của khách đó
- [x] Checkout chỉ đặt được khi đã đăng nhập

### Việc còn trên web

- [x] Khách hủy đơn khi badge còn Chờ xác nhận
- [x] Quên mật khẩu in link đặt lại ra log backend

### Chỉnh giao diện nhẹ

- [x] Gỡ câu miễn phí vận chuyển trên header, footer và chính sách: từ 500.000 đ chỉ với giao tiêu chuẩn. Giao cồng kềnh vẫn 55.000 đ
- [x] Gỡ dòng placeholder tên công ty, mã số thuế, hotline và email ở footer
- [x] Footer ghi website này là đồ án môn học, không phải cửa hàng thương mại

### Thanh toán giả lập bằng QR

COD không có mã QR, vẫn trả khi nhận hàng. Chuyển khoản và VNPAY/MoMo bỏ số tài khoản giả. Sau khi có mã đơn, trang xác nhận hiện QR và một liên kết bấm được tới trang giả lập. Bấm xác nhận trên trang đó mới đánh dấu đã thanh toán. Badge giao hàng không đổi. Không gọi cổng thật, không thêm bảng mới.

- [x] `POST /store/orders/:id/mock-payment-link` phát token cho khách của đơn. Xác nhận công khai bằng token, ghi `mock_payment_status=paid`
- [x] Trang xác nhận hiện QR và liên kết **Mở trang giả lập** cho chuyển khoản và VNPAY/MoMo
- [x] Trang `/pay/mock` ghi đây là thanh toán giả lập và có nút xác nhận
- [x] Lịch sử đơn hiện Chưa thanh toán, Đã thanh toán, hoặc Thanh toán khi nhận hàng

### 3. Mobile theo web đã chốt

- [ ] Đặt hàng trên app, cùng luật checkout web
- [ ] Tab Đơn hàng hiện đơn của khách
- [ ] Tab Tài khoản dùng cùng tài khoản Medusa
- [ ] SQLite giữ thêm snapshot để xem khi mất mạng: dòng giỏ, đơn của khách, hồ sơ và một địa chỉ mặc định. Danh mục và combo giữ như hiện tại. Không có checklist, không lưu kết quả quiz thành bảng riêng
- [ ] Mất mạng thì chỉ đọc snapshot. Nút thêm giỏ, sửa số lượng, xóa dòng, đặt hàng, hủy đơn, thanh toán giả lập và sửa hồ sơ tắt, vì các việc đó cần server. Có mạng thì gọi server như web, rồi ghi đè snapshot. JWT khách để `expo-secure-store` khi làm đăng nhập, không để SQLite

### 4. Dọn phần thừa trong `mock-adapter.ts`

File vừa chứa bộ lọc đang chạy, vừa chứa backend giả. Không viết lại bộ lọc, không đổi quiz, danh mục hay công thức giỏ. Không tách file và không đổi đường import của các hàm lọc trong lượt này.

Giữ trong file vì storefront đang gọi trên catalog Medusa:

- `queryProductList`, `queryCollectionBrands`, `findCatalogProduct`
- `previewFinderOnCatalog`, `recommendFinderOnCatalog` và mảng câu hỏi quiz
- `buildFinderBundleGroups`
- `calculateCartTotals`. Ngưỡng 500.000 đ, phí tiêu chuẩn 35.000 đ và VAT 8% lấy từ `site-legal.ts`, không đọc kho giả

- [ ] `src/lib/api/index.ts` ngừng trải cả `mockAdapter`. Chỉ gắn những hàm còn được gọi
- [ ] Xóa object `mockAdapter` và dữ liệu chỉ nó dùng: `catalog.json`, combo giả, tài khoản giả, đơn giả, giao hỏa tốc, `previewBundleCustomization`
- [ ] `BundleDetailView` bỏ lời gọi preview. Combo live đã có `isCustomizable = false`, nên nhánh đổi món không chạy
- [ ] `/checkout/success` và `/order/confirmed` bỏ `getOrder` của mock. Đơn thật vẫn lấy từ snapshot `sessionStorage` mà checkout đã ghi
- [ ] Xóa `src/mocks/catalog.json` khi không còn file nào import

## Ngoài phạm vi hiện tại

- [ ] Trang pháp lý và VAT riêng
