# Đặc tả Dự án & Nghiệp vụ: Peakgear E-Commerce Ecosystem

Kiến trúc và đặc tả từng client nằm ở [docs/web.md](./web.md) và [docs/mobile.md](./mobile.md). Hợp đồng request và response nằm trong [docs/feature](./feature):

- [Xem hàng và combo cố định](./feature/xem-hang-va-combo.md)
- [Gear-Finder và bộ giảm 10%](./feature/gear-finder.md)
- [Giỏ hàng và đặt hàng](./feature/gio-va-dat-hang.md)
- [Tài khoản khách và thanh toán SePay](./feature/tai-khoan-va-thanh-toan.md)
- [Trả hàng](./feature/tra-hang.md)
- [Nhận xét](./feature/nhan-xet.md)

## 1. Tổng quan dự án
- **Tên dự án:** Peakgear — Hệ thống thương mại điện tử chuyên dụng cho thiết bị trekking, leo núi và cắm trại.
- **Mục tiêu học thuật:**
  - **EC312 (Thiết kế hệ thống TMĐT):** Xây dựng nền tảng Headless E-Commerce hoàn chỉnh với Web Storefront và các tính năng mở rộng Gear-Finder, bộ giảm 10%, combo cố định, đặt hàng và tài khoản khách.
  - **EC402 (Phát triển ứng dụng TMĐT di động):** Ứng dụng di động dùng cùng lõi. Hành vi đang chạy nằm ở mục 4.
- **Danh mục:** Thiết bị outdoor (balo, lều, giày trekking, trang phục, bếp và dụng cụ sinh tồn). Đặc tả không ràng buộc số lượng SKU.
- **Thị trường & Tiền tệ:** Việt Nam. Đơn vị tiền tệ `vnd`, số nguyên, không nhân 100.
- **Storefront** ghi website này là đồ án môn học, không phải cửa hàng thương mại. Không có cổng admin trên storefront. Admin dùng Medusa Admin.
- **Đồ án:** Trường Đại học Công nghệ Thông tin - ĐHQG TPHCM, Khoa Hệ thống Thông tin, môn EC312, lớp EC312.R12, nhóm Peakgear, giảng viên ThS. Trình Trọng Tín.

---

## 2. Kiến trúc hệ thống (Headless Monorepo)
Hệ thống dùng chung một lõi Backend và Cơ sở dữ liệu duy nhất để đồng bộ tồn kho, đơn hàng và dữ liệu người dùng giữa Web và Mobile:

- **`apps/backend` (MedusaJS v2):** Danh mục, biến thể, giỏ, đơn, vận đơn và Store API. Gear-Finder, combo và thanh toán SePay không có custom module và không có bảng Postgres riêng; chúng dùng metadata của sản phẩm, dòng giỏ và đơn, cùng inventory kit của Medusa. Nhận xét dùng module `productReview` và bảng `product_review`.
- **`Database` (PostgreSQL):** Stack Docker local dùng PostgreSQL 16 với database mới được seed từ catalog. Môi trường dev trước đây có thể dùng Supabase. Kế hoạch EC2 dùng PostgreSQL trong Docker.
- **`Redis`:** Stack Docker dùng Redis 7 cho cache, event bus, workflow và locking của Medusa.
- **`Nginx`:** Reverse proxy của stack Docker, web local tại `http://localhost:8080`, API và Admin tại `http://localhost:8081`. Trên EC2, web dùng `https://peakgearvn.xyz`, API và Admin dùng `https://api.peakgearvn.xyz` với chứng chỉ Let's Encrypt.
- **`Storage` (Cloudinary):** Ảnh sản phẩm. Storefront và admin dùng URL ảnh đó.
- **`apps/storefront` (Next.js App Router):** Giao diện mua sắm trên web.
- **`apps/mobile` (React Native / Expo):** Ứng dụng Android. Kết nối máy ảo qua `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, mặc định `http://10.0.2.2:9000`.
- **Thanh toán hoàn tất giỏ:** `pp_system_default`. Đây là provider hệ thống để `cart.complete` tạo đơn, không phải cổng ngân hàng. Phí giao đi qua fulfillment provider `manual_manual`.

---

## 3. Nghiệp vụ web

### A. Xem hàng, giỏ và đặt hàng
1. Khách duyệt danh mục hoặc tìm sản phẩm theo thuộc tính trong `metadata`. Sản phẩm vào danh mục khi có `metadata.gear_group` hợp lệ. Combo có `metadata.kind = "combo"` không đi vào danh mục sản phẩm lẻ.
2. Xem hàng và quiz Gear-Finder không cần đăng nhập. Thêm vào giỏ (món lẻ, combo, bộ Gear-Finder) và đặt hàng bắt buộc JWT khách. Chưa đăng nhập thì nút thêm giỏ mở trang đăng nhập. `transferCart` lúc tạo giỏ gắn giỏ vào tài khoản đang đăng nhập. Checkout gọi lại `transferCart`. Giỏ đang mở được lấy theo khách đó qua `GET /store/customers/me/cart`. Đơn cũ không tự gắn vào tài khoản mới.
3. Địa chỉ Việt Nam: `first_name` là họ tên, `address_1` là đường, `address_2` là phường, `city` là tỉnh hoặc thành phố, `province` là quận hoặc huyện, `country_code` là `vn`.
4. Hệ thống tự chọn cách giao, khách không chọn. Giỏ có lều (`tent`), gậy (`pole`) hoặc combo có thành phần `shelter` thì gắn giao cồng kềnh (`bulky`), luôn 55.000 đ. Giỏ còn lại gắn giao tiêu chuẩn (`standard`): 35.000 đ, hoặc 0 khi `item_total` từ 500.000 đ. Miễn phí không phải mã giảm.
5. `metadata.payment_method` nhận `cod` hoặc `bank_transfer`. VAT 8% trên giao diện là phần giải thích `Math.round((hàng sau giảm * 8) / 108)` và không cộng vào tổng. Checkout không có form hóa đơn VAT.
6. Admin tạo vận đơn trên Medusa Admin. Đơn `bank_transfer` chỉ tạo vận đơn được khi `metadata.payment_status` là `paid`. Đơn COD tạo vận đơn được khi chưa thu tiền. Tạo vận đơn không đổi `order.status` thành `completed`. Storefront và app map badge từ trạng thái đơn, trạng thái vận đơn và số lượng yêu cầu trả còn mở: hủy đơn, đã trả hàng, trả một phần, đã yêu cầu trả hàng, hoàn tất, đang giao, đã xác nhận, chờ xác nhận. Hủy vận đơn khi đơn còn `pending` thì badge về Chờ xác nhận. Khách hủy được khi đơn còn `pending` và chưa có vận đơn đang mở, qua `POST /store/orders/:id/cancel`. Đơn chuyển khoản đã `paid` phải gửi ngân hàng, số tài khoản và tên chủ tài khoản; sau hủy đơn sang `pending_refund` để hoàn cả tổng đơn. Chi tiết đơn hiện mã vận đơn và link theo dõi sau khi ship.
7. Khách gửi yêu cầu trả trên web hoặc app qua `POST /store/orders/:id/returns` khi đơn đã giao, trong 30 ngày từ `delivered_at`, hàng còn tem và chưa dùng. Combo trả cả dòng. Bộ Gear-Finder trả từng món. Chỉ hoàn tiền hàng. Form web bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản; server lưu STK vào metadata đơn. Web có nút **Trả hàng** ở cuối chi tiết đơn, bấm mới mở form. Khi kho chưa nhận, badge là **Đã yêu cầu trả hàng**. Admin nhận hàng trên Medusa Admin thì cộng tồn và ghi `payment_status = pending_refund` cùng `refund_amount` tiền hàng đã nhận. Admin chuyển khoản tay rồi bấm đã hoàn tiền để ghi `refunded`. Danh sách Orders vẫn hiện Fulfillment Delivered sau khi giao; admin lọc đơn trả ở trang **Trả hàng**. App có nút trả hàng và gửi đủ STK; badge và nhãn tiền dùng cùng luật web. App mất mạng thì không gửi được yêu cầu trả.
8. Khách viết nhận xét sau khi đơn đã giao, một lần cho mỗi sản phẩm. Sao từ 1 đến 5, nội dung không bắt buộc, tối đa 1000 ký tự, hiện ngay. Combo nhận xét trên mã combo. Trang chi tiết web chỉ hiện điểm trung bình và hai nhận xét đầu, **Xem thêm** mở hết danh sách, không có form viết. Form viết trên web nằm trên chi tiết đơn đã giao, có nút **Nhận xét** cạnh giá mỗi dòng đủ điều kiện và badge **Đã nhận xét** khi đã gửi. App cũng viết nhận xét ở chi tiết đơn đã giao, trang sản phẩm/combo chỉ xem hai nhận xét đầu và Xem thêm. Thẻ danh mục và sort **Được đánh giá cao** dùng điểm thật. Mất mạng thì app chỉ xem bản đã tải.

### B. Smart Gear-Finder (lọc trang bị trên client)
- **Bài toán:** Người mới đi trekking không biết cần mua gì. Quiz giúp thu hẹp danh sách sản phẩm theo thông số họ vừa chọn.
- **Không có API riêng và không có bảng lưu quiz.** Server Next tải catalog một lần bằng `GET /store/products` (phân trang, các trang sau chạy cùng lúc, mỗi đợt tối đa 4 request), rồi gửi mảng đó xuống trang quiz và trang kết quả. Trình duyệt lọc trên mảng này khi đổi câu trả lời hoặc bỏ một tiêu chí, không gọi lại Medusa. Refresh và link chia sẻ vẫn đúng vì server gửi lại mảng đã cache cùng query trên URL. Thuộc tính lọc nằm trong `metadata` của sản phẩm. Nhóm trang bị (`metadata.gear_group`) dùng các giá trị: `backpack`, `footwear`, `clothing`, `wearable_accessory`, `tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`.
- Combo không vào tập lọc.
- **Trang kết quả có 2 tab:**
  1. **Sản phẩm lẻ:** toàn bộ sản phẩm còn lại sau khi lọc. Thêm từng món bằng line item thường. Không giảm giá riêng.
  2. **Bundle:** một bộ cho mỗi lần quiz, tách khỏi combo cố định. Dưới 3 nhóm thì tab trống. Từ 3 nhóm trở lên, bộ gồm món đã chọn của mọi nhóm còn sản phẩm. Mỗi nhóm mặc định lấy sản phẩm còn hàng, rồi giá `vnd` cao nhất. Khách đổi sang món khác cùng nhóm, chỉ trong tập đã lọc. Món đang chọn hiện ảnh, tên nhóm, tên và giá. Bấm **Đổi món** mở danh sách cùng nhóm, mỗi dòng nhỏ hơn, cũng có ảnh, tên và giá. Một nhóm mở tại một thời điểm. Bấm ra ngoài hoặc Escape thì đóng. Món hết hàng vẫn hiện, ghi Hết hàng, và không chọn được. Nhóm chỉ có một món thì nút Đổi món tắt.

### C. Bundle từ kết quả lọc
- **Bài toán:** Ghép một bộ từ danh sách vừa lọc và giảm 10% chỉ trên bộ đó.
- Không có module `gear-finder`. Không có `POST /store/gear-finder`. Mức giảm này không phải mã khách gõ được, và không áp cho sản phẩm lẻ hay combo cố định.
- **Thêm bộ vào giỏ** gọi `POST /store/carts/:id/bundles` với `source: "finder"`. Route này yêu cầu JWT khách:
  1. Server kiểm tra các biến thể thuộc ít nhất 3 nhóm `gear_group` khác nhau. Có thể nhiều hơn 3. Không đủ thì từ chối.
  2. Mỗi biến thể chỉ xuất hiện một lần và chưa được nằm sẵn trong giỏ.
  3. Mỗi biến thể là một line item riêng, cùng `metadata.bundle_id` và `metadata.bundle_source = "finder"`.
  4. Server ghi adjustment `finder-bundle` bằng 10% đơn giá nhân số lượng của từng dòng đó, làm tròn số nguyên `vnd`.
  5. Khi giỏ tính lại, adjustment được gắn lại cho các dòng còn `bundle_source = "finder"`.
- Storefront gom các dòng cùng `bundle_id` thành một khối và xóa cả bộ bằng từng lần xóa dòng. Admin, tồn kho và vận đơn vẫn thấy từng sản phẩm. Giá sau giảm lấy từ cart server trả về.

### D. Combo cố định
- **Bài toán:** Bán sẵn một số gói trang bị, bên cạnh bộ ghép từ Gear-Finder.
- Combo là **một sản phẩm** với **giá bán cố định** và `metadata.kind = "combo"`. Có trên trang chủ và `/bundles/[handle]`. Khách không đổi thành phần. Không có mức giảm bậc 10/15/20.
- Thành phần nằm trong `metadata.components`. Tồn là inventory kit: biến thể combo liên kết inventory item của từng thành phần với `required_quantity`.
- Trong giỏ, combo là một dòng với giá cố định, không gắn `bundle_id`. Mã giảm giá công khai của cửa hàng áp lên dòng này như sản phẩm thường, khi combo đủ điều kiện của mã. Mức giảm của bundle Gear-Finder không gắn vào combo.
- Bốn combo seed: Day-Hike, Trekking, Chinh Phục, Cắm Trại.

### E. Tài khoản khách
- Đăng ký và đăng nhập bằng Medusa Auth `emailpass`. Email lưu dạng chữ thường.
- Khách cũng đăng nhập Google trên web. Lần đầu tạo customer từ email Google. Nếu email đã có tài khoản mật khẩu thì gắn identity Google vào customer đó qua `POST /auth/link`. Admin không dùng Google. App có đăng nhập Google qua trình duyệt, dùng callback web và trao đổi mã xác thực một lần. Đã kiểm thử Google thật với cấu hình OAuth Web trên Pixel 7; production cần callback đã đăng ký.
- Hồ sơ có tên, số điện thoại Việt Nam và một địa chỉ giao mặc định. Địa chỉ map cùng quy tắc với checkout.
- Đổi mật khẩu khi đang đăng nhập đi qua `POST /store/customers/me/password`: xác thực mật khẩu hiện tại, rồi cập nhật provider với `entity_id` là email. Mật khẩu mới dài từ 8 ký tự, có chữ và số.
- Quên mật khẩu dùng sự kiện `auth.password_reset`. Subscriber gửi mail link `/account/reset-password` qua Gmail SMTP. Link vẫn in ra log backend nếu gửi mail lỗi.
- Lịch sử đơn là `sdk.store.order.list` của đúng khách đó.

### F. Thanh toán SePay
- COD không có QR. Nhãn tiền là "Thanh toán khi nhận hàng". Nút Thanh toán không hiện với đơn COD.
- Chuyển khoản tạo đơn ngay, giữ QR VietQR 10 phút. Trang xác nhận và chi tiết đơn gọi `GET /store/orders/:id/payment`. Trong hạn, lịch sử đơn mở lại được QR.
- SePay gửi `POST /hooks/sepay` khi tiền vào. Server khớp mã `PG` + `display_id`, đúng số tiền, rồi ghi `metadata.payment_status = paid`. Khách không tự xác nhận đã trả.
- Hết 10 phút chưa trả thì hủy đơn và trả tồn.
- Cờ tiền không đổi badge giao hàng. Đơn online chưa có cờ hiện "Chưa thanh toán". Admin không tạo vận đơn cho đơn `bank_transfer` khi cờ chưa `paid`.

---

## 4. Ứng dụng di động (EC402)

App dùng cùng Store API và cùng luật tiền, giao hàng, combo, bộ Gear-Finder với web. JWT và mã khách nằm ở `expo-secure-store`, không ghi vào SQLite.

Đã có:

- Trang chủ, danh mục, chi tiết sản phẩm, chi tiết combo. Thẻ và màn chi tiết hiện điểm nhận xét thật. Danh mục có sort đánh giá.
- Quiz Gear-Finder lọc trên máy. Tab bộ chỉ hiện từ 3 nhóm. Mỗi nhóm mặc định món còn hàng, rồi giá `vnd` cao nhất. Bộ hiển thị thành danh sách dọc; nút Đổi món mở các lựa chọn trong cùng nhóm, mỗi lần mở một nhóm. Món hết hàng vẫn hiển thị nhưng không chọn được. Lựa chọn được giữ khi chuyển giữa hai tab kết quả. Tab bộ tính tạm giảm 10% trên máy để khách xem trước. Giỏ thật chỉ nhận adjustment `finder-bundle` do server ghi.
- Giỏ: món lẻ, bộ finder, combo một dòng. Phí giao theo luật web.
- Đăng nhập, đăng ký, đăng xuất và quên mật khẩu. Link đặt lại gửi qua mail. App không có màn đặt lại mật khẩu.
- Tab Tài khoản sửa tên, số điện thoại Việt Nam và một địa chỉ mặc định. Đổi mật khẩu gọi `POST /store/customers/me/password`.
- Màn đặt hàng: địa chỉ Việt Nam điền sẵn từ hồ sơ, hệ thống chọn cách giao, `payment_method` là `cod` hoặc `bank_transfer`, checkbox điều khoản chưa tích sẵn. Không có form hóa đơn VAT.
- Màn xác nhận hiện mã đơn, dòng hàng, phí giao và tổng. Chuyển khoản dùng VietQR qua `GET /store/orders/:id/payment`, tự cập nhật trạng thái và hết hạn sau 10 phút như web. COD không có QR.
- Tab Đơn hàng liệt kê đơn của khách, mở chi tiết và hủy khi badge còn Chờ xác nhận. Nút Thanh toán chỉ hiện với đơn online chưa trả. Chi tiết đơn hiện mã vận đơn sau khi ship. Chi tiết đơn đã giao có nút **Trả hàng** mở form, bắt buộc STK; hủy đơn chuyển khoản đã trả cũng phải nhập STK. Khi kho chưa nhận, badge là **Đã yêu cầu trả hàng**. Khi kho nhận, badge tính từ số lượng hàng đã nhận trả. App đọc `payment_status` gồm `paid`, `pending_refund` và `refunded`, giữ hỗ trợ cờ mock cho đơn cũ. Chi tiết đơn có nút nhận xét từng sản phẩm; màn sản phẩm/combo hiện hai nhận xét đầu và Xem thêm. Tiến độ đồng bộ và kiểm thử app nằm ở [PLAN.md, mục 15](./PLAN.md#15-mobile--đồng-bộ-nhận-xét-trả-hàng-và-hoàn-tiền).

`expo-sqlite` giữ danh mục, combo, điểm nhận xét, danh sách nhận xét theo sản phẩm, mã giỏ của phiên, và snapshot theo khách: dòng giỏ, đơn, hồ sơ và một địa chỉ mặc định. Giỏ mở lấy bằng `GET /store/customers/me/cart`. Mất mạng, nghĩa là lời gọi không có status HTTP, thì chỉ đọc snapshot. Thêm giỏ, sửa giỏ, đặt hàng, hủy đơn, kiểm tra thanh toán, sửa hồ sơ, gửi nhận xét và gửi yêu cầu trả hàng không chạy. Có mạng thì các việc đó đi qua Store API, rồi ghi đè snapshot. 401 hoặc 403 lúc tải phiên khách thì xóa JWT và không đọc snapshot hồ sơ. Lỗi HTTP khi tải giỏ thì giỏ trống, không đọc snapshot và không xóa JWT. Không có checklist Gear-Finder, không lưu kết quả quiz thành bảng riêng, và không có thông báo đẩy.
