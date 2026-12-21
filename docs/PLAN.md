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
- [x] Storefront và app ngừng đọc `src/mocks/catalog.json`. File giữ lại để script seed danh mục và combo đọc

### 5. Trả hàng

Ghi ngày 19/12/2026. Đã chốt: khách gửi trên web hoặc app, admin vẫn tạo được trên Medusa; đã giao + 30 ngày từ `delivered_at` + checkbox tem mác; combo trả cả dòng; finder trả từng món; chỉ hoàn tiền hàng; kho nhận thì `mock_payment_status = refunded` và cộng tồn. Đơn online chưa `paid` không tạo vận đơn.

- [x] Chốt điều kiện trả, phạm vi hoàn tiền, combo và bộ Gear-Finder
- [x] Khách gửi yêu cầu trả trên đơn đã giao (web)
- [x] Admin nhận hàng hoàn trên Medusa Admin, cộng lại tồn
- [x] Badge và chi tiết đơn hiện trạng thái trả
- [x] App: form trả trên chi tiết đơn
  - Client `GET`/`POST /store/orders/:id/returns` trong `apps/mobile/src/lib`, JWT và `x-publishable-api-key`
  - Form trên chi tiết đơn theo luật web: combo cả dòng, finder từng món, checkbox tem, ghi chú tối đa 500
  - Map `mock_payment_status = refunded` thành `paymentState` `refunded` và nhãn Đã hoàn tiền
- [x] App: ghi trạng thái trả và nhãn `refunded` vào snapshot SQLite
  - Snapshot giữ badge `returned` / `partially_returned` và `paymentState` / `paymentLabel`
  - `remapStoredPayment` giữ `refunded` khi đọc offline
  - Sau gửi trả, tải lại đơn từ server và ghi đè snapshot của khách
- [x] App: tắt gửi trả khi mất mạng
  - Không gọi GET điều kiện trả và không POST khi cờ mất mạng
  - Vẫn hiện badge và nhãn đã lưu trên snapshot
  - Cập nhật `docs/feature/tra-hang.md`, `docs/mobile.md` và `docs/PROJECT_SPEC.md`

### 6. Nhận xét

Ghi ngày 19/12/2026. Tính năng mới, chưa có trong hợp đồng hiện tại. Làm sau trả hàng. Không dùng `rating` / `reviewCount` giả trong `catalog.json`.

- [x] Chốt ai được viết nhận xét và hiện ở đâu
- [x] Lưu nhận xét thật, không bịa số sao
- [x] Trang sản phẩm web và màn chi tiết app hiện nhận xét
- [x] Sort **Được đánh giá cao** dùng điểm thật

### 7. Mail thật

Ghi ngày 20/12/2026. Gửi bằng Gmail SMTP và app password. Secret để trong `.env`, không commit. Dùng chung một khung mail PeakGear, mỗi việc một mẫu nội dung. Web trước.

- [x] Cấu hình gửi mail: host, cổng, tài khoản, app password, địa chỉ gửi
- [x] Quên mật khẩu gửi link `/account/reset-password` thay vì chỉ in ra log backend
- [x] Đặt hàng xong gửi mail xác nhận đơn: mã đơn, dòng hàng, phí giao, tổng, cách trả
- [x] SePay báo đã nhận tiền thì gửi mail đã thanh toán
- [x] Hủy đơn gửi mail đã hủy
- [x] Admin ship gửi mail đang giao, kèm mã vận đơn nếu có
- [x] Khách gửi trả hàng thì gửi mail đã nhận yêu cầu trả
- [x] Kho nhận hàng hoàn thì gửi mail đã nhận hàng trả, đang chờ hoàn tiền. Admin bấm đã hoàn tiền thì gửi mail đã hoàn
- [x] Cập nhật `docs/PROJECT_SPEC.md`, `docs/web.md` và `docs/feature/tai-khoan-va-thanh-toan.md`

### 8. Hạ tầng production web

Ghi ngày 20/12/2026. Đưa web lên EC2 với Docker Compose. Nginx reverse proxy. Redis chạy trong mạng Docker, không public. Postgres giữ trên Supabase. Ảnh giữ trên Cloudinary. App mobile chưa nằm trong lượt này.

- [ ] Dockerfile backend và storefront. Storefront bật `output: "standalone"`. `NEXT_PUBLIC_*` truyền lúc build
- [ ] `docker-compose.yml`: Nginx, storefront, backend, Redis
- [ ] Redis cho cache, event bus, workflow và locking của Medusa. Chỉ lắng nghe trong mạng nội bộ
- [ ] Nginx: `https://tenmien` vào storefront, `https://api.tenmien` vào backend. Chỉ mở 80/443. Let's Encrypt
- [ ] Biến production: CORS đúng domain, `STOREFRONT_URL`, `JWT_SECRET`, `COOKIE_SECRET`, publishable key, `DATABASE_URL` Supabase
- [ ] Google OAuth production: publish app từ Testing sang In production để mọi tài khoản Google đăng nhập được, không chỉ Test users
- [ ] Google OAuth client thêm origin `https://tenmien` và redirect `https://tenmien/account/google/callback`. Giữ URI local `http://localhost:3000/account/google/callback`
- [ ] Biến production Google: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL=https://tenmien/account/google/callback`. Khớp từng ký tự với Console
- [ ] Backend chạy migrate trước khi start. Healthcheck `/health`
- [ ] Không public cổng 3000, 9000 và Redis
- [ ] Cập nhật README phần deploy

### 9. Thanh toán SePay trên web

Ghi ngày 20/12/2026. Đã chốt: bỏ VNPAY/MoMo; checkout còn COD và chuyển khoản SePay/VietQR. COD tạo đơn ngay, không QR. Chuyển khoản tạo đơn ngay, trạng thái chờ thanh toán, hiện QR, giữ 10 phút. Trong 10 phút đơn vẫn nằm trong danh sách, mở lại vẫn còn QR. SePay webhook mới được đánh dấu đã trả. Hết 10 phút chưa trả thì hủy đơn và trả tồn. Khách không tự bấm đã thanh toán. Làm web trước.

- [x] Checkout web bỏ mục VNPAY/MoMo. `payment_method` còn `cod` và `bank_transfer`
- [x] Đặt chuyển khoản: `cart.complete` tạo đơn ngay, ghi hạn thanh toán 10 phút, hiện QR VietQR với số tiền `vnd` nguyên và nội dung chứa mã đơn
- [x] Trang xác nhận và chi tiết đơn hiện QR, đếm ngược, tự hỏi lại trạng thái. Trong hạn, danh sách đơn vẫn mở lại được QR
- [x] `POST /hooks/sepay` nhận webhook: kiểm tra chữ ký hoặc API key, khớp mã đơn và số tiền, chống trùng, rồi mới ghi đã thanh toán
- [x] Job hết hạn: đơn chuyển khoản chưa trả quá 10 phút thì hủy và trả tồn
- [x] Guard fulfill đọc trạng thái đã trả thật, không còn `mock_payment_status`
- [x] Gỡ `/pay/mock`, nút xác nhận giả lập và `POST /store/orders/:id/mock-payment`
- [x] Test webhook local bằng ngrok trỏ vào backend
- [x] Cập nhật `docs/PROJECT_SPEC.md`, `docs/web.md` và `docs/feature/tai-khoan-va-thanh-toan.md`

### 9b. Hoàn tiền khi hủy đơn chuyển khoản đã trả

Ghi ngày 20/12/2026. Phát hiện khi test SePay web. Hủy đơn đã `paid` lúc còn Chờ xác nhận phải lấy STK để hoàn tiền. COD và chuyển khoản chưa trả hủy như cũ, không hỏi STK. Hủy trước khi giao hoàn cả tổng đơn, gồm phí giao. Trả hàng sau giao vẫn theo mục 11, chỉ hoàn tiền hàng. Nhóm chuyển khoản tay. Admin bấm đã hoàn tiền thì web hiện Đã hoàn tiền. Làm web trước. App làm sau.

- [x] Popup hủy web: đơn chuyển khoản đã `paid` bắt buộc ngân hàng, số tài khoản, tên chủ tài khoản. Thiếu thì không gửi được
- [x] `POST /store/orders/:id/cancel` nhận STK khi đơn đã trả. Lưu metadata, hủy đơn, trả tồn, ghi `payment_status = pending_refund`
- [x] COD, chuyển khoản chưa trả, và job hết hạn không đòi STK, không ghi chờ hoàn tiền
- [x] Web hiện **Chờ hoàn tiền** rồi **Đã hoàn tiền**. Nút hủy ẩn khi đã hủy
- [x] Admin xem STK trên đơn đã hủy chờ hoàn. Nút **Đã hoàn tiền** dùng chung với mục 12 nếu đã có, chưa có thì làm tối thiểu trên đơn
- [ ] Form hủy app cũng bắt buộc STK khi đơn đã trả, làm sau web
- [x] Cập nhật `docs/feature/tai-khoan-va-thanh-toan.md`, `docs/web.md`, `docs/PROJECT_SPEC.md`

### 10. Thanh toán SePay trên app

Ghi ngày 20/12/2026. Làm sau web. Cùng luật: COD không QR; chuyển khoản tạo đơn ngay, giữ QR 10 phút, hết hạn hủy và trả tồn. App không tự xác nhận đã trả.

- [ ] Checkout app bỏ VNPAY/MoMo. Còn COD và chuyển khoản SePay/VietQR
- [ ] Màn xác nhận và chi tiết đơn hiện QR, đếm ngược, mở lại từ danh sách đơn khi còn hạn
- [ ] App hỏi trạng thái đã trả từ server. Không có nút giả lập
- [ ] Hết hạn hoặc đã hủy thì ẩn QR
- [ ] Mất mạng không tạo đơn và không giả thanh toán. Snapshot chỉ đọc đơn đã lưu
- [ ] Cập nhật `docs/mobile.md` và `docs/PROJECT_SPEC.md`

### 11. Hoàn tiền trả hàng thật

Ghi ngày 20/12/2026. Làm cùng hoặc ngay sau SePay web. Nhận hàng và hoàn tiền là hai bước. Form trả hàng bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản. Kho nhận hàng thì cộng tồn, đơn sang chờ hoàn tiền, gửi mail đã nhận hàng. Nhóm chuyển khoản tay đúng tiền hàng, phí giao không hoàn. Admin bấm đã hoàn tiền thì web hiện Đã hoàn tiền và gửi mail đã hoàn. Không nhờ khách reply mail để lấy STK. COD cũng cần STK nếu hoàn tiền hàng.

- [x] Form trả hàng web thêm ngân hàng, số tài khoản, tên chủ tài khoản. Thiếu thì không gửi được
- [x] Lưu thông tin nhận hoàn vào metadata return hoặc đơn. Admin xem được trên đơn hoặc return
- [x] Nhận hàng hoàn không còn ghi đã hoàn tiền ngay. Đổi từ `mock_payment_status = refunded` sang trạng thái chờ hoàn tiền
- [x] Nút admin **Đã hoàn tiền** chỉ hiện khi kho đã nhận và chưa hoàn. Bấm thì ghi đã hoàn. Gửi mail để mục 7
- [x] Web hiện Chờ hoàn tiền rồi Đã hoàn tiền
- [ ] Form trả hàng app cũng bắt buộc STK, làm sau web
- [x] Cập nhật `docs/feature/tra-hang.md`, `docs/web.md`, `docs/mobile.md` và `docs/PROJECT_SPEC.md`

### 12. Admin: hoàn tiền, dashboard, xóa đơn đã hủy

Ghi ngày 20/12/2026. Giữ Medusa Admin và các trang sẵn có. Không làm lại toàn bộ giao diện. Trang combo hiện có giữ nguyên.

- [x] Widget hoặc khối trên đơn/return hiện ngân hàng, số tài khoản, tên chủ tài khoản và trạng thái hoàn tiền
- [x] Nút **Đã hoàn tiền** gọi API admin, có xác nhận trước khi ghi
- [x] Trang Dashboard trong Medusa Admin: số đơn và doanh thu theo ngày, đơn chờ thanh toán / đã trả / COD, đơn chờ xác nhận / đang giao / hoàn tất, yêu cầu trả / chờ hoàn tiền / đã hoàn
- [x] Xóa đơn đã hủy: nút trên đơn đã hủy, hộp xác nhận. Không xóa đơn đã thanh toán hoặc đã giao. Đơn hủy sau khi đã trả chỉ xóa được khi đã hoàn tiền
- [x] API admin xóa đơn đã hủy, từ chối đơn chưa hủy
- [x] Cập nhật README hoặc `docs/web.md` phần admin

### 13. Trang chính sách dạng đồ án sinh viên

Ghi ngày 20/12/2026. Web đã có 5 trang `/policies/[slug]` và form VAT trên checkout. Không dựng công ty giả, không ghi MST, giấy phép hay đã thông báo Bộ Công Thương. Sửa nội dung cho khớp luật đang chạy: COD và chuyển khoản SePay, giữ đơn 10 phút, trả hàng 30 ngày, hoàn tiền hàng, không đổi size, phí giao 35.000 / 55.000 / freeship tiêu chuẩn từ 500.000 đ. Làm sau khi nhóm gửi thông tin liên hệ.

- [x] Chốt thông tin hiện trên trang: trường, khoa, môn, tên nhóm, thành viên, email liên hệ, điện thoại nếu công bố, giảng viên nếu ghi
- [x] Chốt form VAT checkout: giữ để demo hoặc ẩn vì đồ án không xuất hóa đơn thật
- [x] Gỡ placeholder công ty, MST, hotline và badge Bộ Công Thương trong `site-legal.ts`
- [x] Sửa 5 trang chính sách cho khớp COD, SePay, trả hàng và phí giao hiện tại. Bỏ câu đổi size, giao 2 giờ và bảo hành 12–24 tháng nếu nhóm không làm bảo hành thật
- [x] Footer và trang chính sách ghi đây là website đồ án môn học, kèm thông tin nhóm đã chốt
- [x] Cập nhật `docs/web.md` và `docs/PROJECT_SPEC.md`

### 14. Đăng nhập Google trên web

Ghi ngày 21/12/2026. Giữ đăng nhập `emailpass`. Thêm Google cho khách trên storefront. Không bật Google cho admin. App làm sau. Secret để trong `.env`, không commit.

- [x] Tạo OAuth client Google loại Web. Redirect local: `http://localhost:3000/account/google/callback`
- [x] Backend bật provider `google` cho actor `customer`. Biến `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- [x] Trang đăng nhập và đăng ký có nút **Đăng nhập bằng Google**
- [x] Trang `/account/google/callback` nhận `code`, lấy JWT, lần đầu tạo customer từ email Google
- [x] Sau đăng nhập Google, giỏ và checkout dùng JWT như đăng nhập email
- [x] Cập nhật `docs/web.md`, `docs/feature/tai-khoan-va-thanh-toan.md` và `docs/PROJECT_SPEC.md`

## Ngoài phạm vi hiện tại

