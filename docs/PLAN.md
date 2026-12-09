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

### 3. Mobile — việc còn lại, làm theo thứ tự

Mọi màn mobile đều tham khảo bố cục trong `docs/previews` và quy tắc form, chữ, luồng của màn web tương ứng.

Đã có, không làm lại: trang chủ, danh mục (lọc hoạt động, sắp xếp, tìm kiếm), chi tiết sản phẩm, chi tiết combo, quiz Gear-Finder, giỏ xem được món lẻ, bộ finder và combo một dòng, đăng nhập và đăng ký. Giỏ mở lấy theo khách đang đăng nhập qua `GET /store/customers/me/cart`. SQLite giữ danh mục, combo và mã giỏ của phiên hiện tại. Tab Đơn hàng liệt kê đơn của khách, mở chi tiết và hủy khi còn Chờ xác nhận. Tab Tài khoản đăng nhập, hiện tên và đăng xuất, chưa sửa hồ sơ hay địa chỉ. Đặt hàng tạo đơn Medusa. Màn xác nhận hiện mã đơn, dòng hàng, phí giao, tổng, và QR cho chuyển khoản hoặc ví. Phí trên giỏ theo luật web: cồng kềnh 55.000 đ, tiêu chuẩn 35.000 đ hoặc 0 sau giảm finder từ 500.000 đ.

Năm mục cũ được tách thành tám mục dưới. Làm từ trên xuống: mục sau dùng dữ liệu mục trước. Phần dọn `mock-adapter.ts` là việc web, không chặn app.

#### 1. Phiên khách

Chặn mọi việc ghi. App chưa có `expo-secure-store` và SDK chưa gửi JWT.

- [x] Thêm `expo-secure-store` trong `apps/mobile`. Lưu JWT ở đó, gắn vào SDK. Không lưu token vào SQLite
- [x] Màn đăng nhập và màn đăng ký, cùng Medusa Auth `emailpass` với web. Email đưa về chữ thường
- [x] Đăng xuất xóa JWT
- [x] Quên mật khẩu gọi cùng luồng reset của Medusa. Không dựng màn đặt lại trên app: link vẫn in ra log backend và mở trang web

#### 2. Giỏ theo tài khoản

Làm ngay sau khi có phiên. Web đã sửa giỏ theo tài khoản ngày 9/12/2026, ghi trong `docs/BUGS.md`. App dùng cùng hợp đồng đó.

- [x] Thêm món lẻ, combo và bộ Gear-Finder chỉ khi đã có JWT. Chưa đăng nhập thì mở màn đăng nhập và quay lại chỗ đang xem. Giỏ không tăng
- [x] `cart_id` gắn với khách đang đăng nhập. Sang tài khoản khác thì hiện giỏ của tài khoản đó. Tài khoản chưa thêm gì thì giỏ trống. Đăng nhập lại tài khoản cũ thì vẫn thấy món tài khoản đó đã thêm

#### 3. Hồ sơ trên tab Tài khoản

Checkout cần địa chỉ này để điền sẵn.

- [x] Tab Tài khoản hiện tên, số điện thoại Việt Nam và một địa chỉ giao mặc định. Sửa hồ sơ và địa chỉ ghi lên khách Medusa
- [x] Đổi mật khẩu khi đang đăng nhập gọi `POST /store/customers/me/password`. Mật khẩu mới dài từ 8 ký tự, có chữ và số, khác mật khẩu hiện tại

#### 4. Phí giao trên giỏ cho đúng luật web

Màn giỏ đang có. Sửa trước khi làm checkout, để số trên giỏ và số lúc đặt hàng là một.

- [x] Khách không chọn cách giao. Giỏ có lều (`tent`), gậy (`pole`), hoặc combo có thành phần nhóm `shelter` thì là giao cồng kềnh 55.000 đ. Giỏ còn lại là giao tiêu chuẩn 35.000 đ, hoặc 0 khi tổng hàng sau giảm finder đạt 500.000 đ
- [x] Bỏ câu "Thanh toán sẽ mở sau". Có hàng trong giỏ thì hiện nút sang màn đặt hàng

#### 5. Màn đặt hàng

Cần phiên, giỏ đúng tài khoản, địa chỉ mặc định và phí giao ở mục trên.

- [x] Màn checkout: địa chỉ Việt Nam, số điện thoại đúng dạng web, điền sẵn từ hồ sơ. Ghi chú đơn nếu có
- [x] Gắn đúng cách giao hệ thống đã chọn, thanh toán `pp_system_default`, ghi cách trả tiền khách chọn (`cod`, `bank_transfer`, `ewallet`) vào metadata đơn
- [x] Checkbox đồng ý điều khoản, mặc định chưa tích. Link sang trang chính sách web đã có. Không viết trang pháp lý mới và không thêm form hóa đơn VAT
- [x] Đặt được đơn Medusa. Combo vẫn một dòng. Giảm 10% chỉ trên dòng `finder-bundle`. VAT không cộng thêm vào tổng

#### 6. Xác nhận đơn và thanh toán giả lập

Cần có mã đơn từ mục 5.

- [x] Màn xác nhận hiện mã đơn, dòng hàng, phí giao và tổng
- [x] Chuyển khoản và VNPAY/MoMo hiện QR và nút mở `STOREFRONT_URL/pay/mock`. Mở bằng trình duyệt, không dựng lại trang giả lập trong app. COD không có QR

#### 7. Tab Đơn hàng

Dùng cùng cách đọc đơn với màn xác nhận.

- [x] Danh sách đơn của đúng khách đang đăng nhập. Mỗi đơn có badge giao hàng và nhãn tiền: Chưa thanh toán, Đã thanh toán, hoặc Thanh toán khi nhận hàng
- [x] Màn chi tiết một đơn
- [x] Hủy đơn khi badge còn Chờ xác nhận. Hộp thoại do app vẽ, nói rõ chỉ hủy được lúc chờ xác nhận, có nút giữ đơn và nút xác nhận hủy

#### 8. Xem khi mất mạng

Làm cuối, khi giỏ, đơn, hồ sơ và địa chỉ đã có bản từ server.

- [x] Sau mỗi lần tải thành công, SQLite ghi thêm snapshot dòng giỏ, đơn của khách, hồ sơ và một địa chỉ mặc định. Danh mục và combo giữ như hiện tại. Không có checklist. Không lưu kết quả quiz thành bảng riêng
- [x] Một cờ mất mạng dùng chung, không chỉ trong danh mục. Mất mạng thì chỉ đọc snapshot. Tắt thêm giỏ, sửa số lượng, xóa dòng, đặt hàng, hủy đơn, mở thanh toán giả lập và sửa hồ sơ. Có mạng thì gọi server như web, rồi ghi đè snapshot

### 4. Dọn phần thừa trong `mock-adapter.ts`

Làm sau mục 3, hoặc khi cần dọn storefront. Không chặn app.

File vừa chứa bộ lọc đang chạy, vừa chứa backend giả. Không viết lại bộ lọc, không đổi quiz, danh mục hay công thức giỏ. Không tách file và không đổi đường import của các hàm lọc trong lượt này.

Giữ trong file vì storefront đang gọi trên catalog Medusa:

- `queryProductList`, `queryCollectionBrands`, `findCatalogProduct`
- `previewFinderOnCatalog`, `recommendFinderOnCatalog` và mảng câu hỏi quiz
- `buildFinderBundleGroups`
- `calculateCartTotals`. Ngưỡng 500.000 đ, phí tiêu chuẩn 35.000 đ và VAT 8% lấy từ `site-legal.ts`, không đọc kho giả

- [x] `src/lib/api/index.ts` ngừng trải cả `mockAdapter`. Chỉ gắn những hàm còn được gọi
- [x] Xóa object `mockAdapter` và dữ liệu chỉ nó dùng: `catalog.json`, combo giả, tài khoản giả, đơn giả, giao hỏa tốc, `previewBundleCustomization`
- [x] `BundleDetailView` bỏ lời gọi preview. Combo live đã có `isCustomizable = false`, nên nhánh đổi món không chạy
- [x] `/checkout/success` và `/order/confirmed` bỏ `getOrder` của mock. Đơn thật vẫn lấy từ snapshot `sessionStorage` mà checkout đã ghi
- [ ] Xóa `src/mocks/catalog.json` khi không còn chỗ nào đọc. Script seed danh mục và combo vẫn đọc đường dẫn này

## Ngoài phạm vi hiện tại

- [ ] Trang pháp lý và VAT riêng
