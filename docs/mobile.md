# Ứng dụng di động (EC402)

Tài liệu này mô tả kiến trúc, tính năng và đặc tả của `apps/mobile`. Cách chạy trên máy ảo Android nằm ở [README.md](../README.md) và [apps/mobile/README.md](../apps/mobile/README.md). App dùng cùng Store API với web. Hợp đồng request và response nằm ở [docs/feature](./feature). Kiến trúc web nằm ở [docs/web.md](./web.md).

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request `/store/*` gửi `x-publishable-api-key`. Máy ảo không gọi `localhost`. URL backend lấy từ `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, mặc định `http://10.0.2.2:9000`. Link thanh toán giả lập mở `EXPO_PUBLIC_STOREFRONT_URL`, mặc định `http://10.0.2.2:3000`.

## 1. Kiến trúc

App là Expo Router và React Native, chạy trên Android. Route chỉ khai báo màn. Nội dung màn nằm trong `src/screens`. Gọi API và cache nằm trong `src/lib`.

```mermaid
flowchart TD
  ui["Màn hình"] --> providers["Auth, Network, Catalog, Cart"]
  providers --> sdk["@medusajs/js-sdk"]
  providers --> sqlite["expo-sqlite: product_cache"]
  providers --> secure["expo-secure-store: JWT và mã khách"]
  sdk --> api["Medusa Store API"]
  ui --> browser["Trình duyệt máy: /pay/mock và trang chính sách web"]
```

Khi mở app, root layout chuẩn bị SQLite và đọc JWT, rồi tải phiên khách. Cây provider theo thứ tự `AuthProvider`, `NetworkProvider`, `CatalogProvider`, `CartProvider`. Tab còn bọc `SearchProvider` cho ô tìm trên header.

Năm tab: Trang chủ, Sản phẩm, Gear-Finder, Đơn hàng, Tài khoản. Header có ô tìm và nút giỏ. Tab Tài khoản không hiện header đó. Các màn đẩy lên stack: chi tiết sản phẩm, chi tiết combo, giỏ, đặt hàng, chi tiết đơn, đăng ký, quên mật khẩu, hồ sơ và đổi mật khẩu.

## 2. Ba chỗ lưu dữ liệu

JWT và mã khách không vào SQLite.

| Chỗ | Khóa | Nội dung |
| --- | --- | --- |
| `expo-secure-store` | `peakgear.customer.jwt` | JWT khách, SDK đọc qua storage tùy biến |
| `expo-secure-store` | `peakgear.customer.id` | Mã khách, để chọn đúng snapshot |
| SQLite `product_cache` | `catalog`, `combos` | Danh mục và combo đã tải, kèm điểm nhận xét |
| SQLite `product_cache` | `review_summaries` | Điểm trung bình và số nhận xét theo sản phẩm |
| SQLite `product_cache` | `reviews:<productId>` | Danh sách nhận xét đã mở |
| SQLite `product_cache` | `cart_id` | Mã giỏ của phiên hiện tại |
| SQLite `product_cache` | `profile:<customerId>` | Hồ sơ và một địa chỉ mặc định |
| SQLite `product_cache` | `cart_lines:<customerId>` | Dòng giỏ của khách đó |
| SQLite `product_cache` | `orders:<customerId>` | Đơn của khách đó |

Bảng cũ `gear_checklist` bị xóa lúc mở database. Không có checklist Gear-Finder và không lưu kết quả quiz thành bảng riêng.

Cờ mất mạng dùng chung. Cờ bật khi lời gọi không có status HTTP. Khi đó app chỉ đọc snapshot. Có mạng thì gọi server như web, rồi ghi đè snapshot của đúng khách. 401 hoặc 403 lúc tải phiên khách thì xóa JWT và không đọc snapshot hồ sơ. Lỗi HTTP khi tải giỏ thì giỏ trống, không đọc snapshot và không xóa JWT.

Việc cần server, và bị tắt khi mất mạng: thêm giỏ, sửa số lượng, xóa dòng, đặt hàng, hủy đơn, mở thanh toán giả lập, sửa hồ sơ, đổi mật khẩu, gửi nhận xét và gửi yêu cầu trả hàng.

## 3. Tính năng

Luật tiền, nhóm trang bị, bộ giảm 10%, combo, phí giao và metadata đơn giống web. Phần dưới chỉ ghi cách app thực hiện luật đó.

### 3.1. Xem hàng và combo

Trang chủ, danh mục, chi tiết sản phẩm và chi tiết combo đọc catalog trong bộ nhớ. Catalog được nạp từ SQLite trước, rồi `GET /store/products` và danh sách combo ghi đè khi có mạng. Kéo để tải lại trên trang chủ gọi lại server.

Danh mục lọc, sắp xếp và tìm trên mảng đã tải. Có sort đánh giá theo điểm thật từ `GET /store/reviews/summaries`. Panel bên phải cho chọn bộ sưu tập, khoảng giá, thương hiệu và chỉ còn hàng; thay đổi chỉ có hiệu lực khi bấm Áp dụng. Thẻ sản phẩm nhiều biến thể mở chi tiết để chọn phân loại trước khi thêm giỏ. Combo là một sản phẩm `metadata.kind = "combo"`, một dòng giá cố định, không đổi thành phần và không vào quiz.

Màn chi tiết sản phẩm và combo hiện danh sách nhận xét. Khách đã đăng nhập gửi nhận xét sau khi đơn đã giao. Mất mạng thì đọc `reviews:<productId>` đã lưu và không gửi được.

### 3.2. Gear-Finder

Quiz và bộ lọc nằm trong `src/lib/finder.ts`. Câu hỏi không gọi API riêng. Kết quả lọc trên catalog đang có trong máy.

Tab bộ chỉ hiện từ 3 nhóm. Mỗi nhóm mặc định món còn hàng, rồi giá `vnd` cao nhất. Bộ hiển thị thành danh sách dọc; nút Đổi món mở các lựa chọn trong cùng nhóm, mỗi lần mở một nhóm. Món hết hàng vẫn hiển thị nhưng không chọn được. Lựa chọn được giữ khi chuyển giữa hai tab kết quả.

Tab bộ tính tạm giảm 10% trên máy để khách xem trước. Số này chưa phải giá giỏ. Thêm bộ vẫn gọi `POST /store/carts/:id/bundles`. Giỏ chỉ nhận adjustment `finder-bundle` do server ghi.

### 3.3. Giỏ và đặt hàng

Giỏ mở lấy bằng `GET /store/customers/me/cart` của khách đang đăng nhập. Chưa đăng nhập thì nút thêm giỏ mở màn đăng nhập và quay lại chỗ đang xem. Giỏ không tăng. Tạo giỏ mới thì `transferCart` ngay, rồi mới thêm dòng. Không gọi `transferCart` trên mã còn trong SQLite lúc đăng nhập. `customer_id` khác khách đang đăng nhập thì bỏ mã đó.

Ba loại dòng giống web: món lẻ, bộ `bundle_source = "finder"`, combo một dòng không giảm 10%.

Khách không chọn cách giao. Giỏ có lều, gậy, hoặc combo có thành phần nhóm `shelter` thì phí cồng kềnh 55.000 đ. Giỏ còn lại là 35.000 đ, hoặc 0 khi tổng hàng sau giảm finder từ 500.000 đ.

Màn đặt hàng điền sẵn địa chỉ Việt Nam và số điện thoại từ hồ sơ. Có ghi chú đơn. Cách trả tiền là `cod`, `bank_transfer` hoặc `ewallet`, ghi vào `metadata.payment_method`. Checkbox điều khoản mặc định chưa tích. Link điều khoản mở trang chính sách của web. App không có form hóa đơn VAT.

Đặt hàng gắn đúng option giao, mở payment session `pp_system_default` và hoàn tất giỏ. VAT 8% chỉ là dòng giải thích, không cộng vào tổng.

Màn xác nhận hiện mã đơn, dòng hàng, phí giao và tổng. COD không có QR. Chuyển khoản và ví có QR và nút mở `STOREFRONT_URL/pay/mock` bằng trình duyệt. Khi quay lại app, màn đơn tải lại trạng thái; nếu đã thanh toán thì cập nhật nhãn tiền và ẩn QR cùng nút mở trang. Badge giao hàng không đổi theo trạng thái thanh toán. Admin không tạo vận đơn khi đơn online chưa `paid`. App không dựng lại trang giả lập.

### 3.4. Tài khoản và đơn hàng

Đăng nhập và đăng ký dùng Medusa Auth `emailpass`, email chữ thường, cùng luật mật khẩu với web. Đăng xuất xóa JWT. Quên mật khẩu gọi luồng reset của Medusa. Link đặt lại gửi qua mail và mở trang web. App không có màn đặt lại mật khẩu.

Tab Tài khoản khi đã đăng nhập hiện tên và mở hồ sơ. Hồ sơ sửa tên, số điện thoại Việt Nam và một địa chỉ giao mặc định, ghi lên khách Medusa. Đổi mật khẩu gọi `POST /store/customers/me/password`.

Tab Đơn hàng liệt kê đơn của đúng khách, có bộ lọc trạng thái. Mỗi đơn có badge giao hàng và một nhãn tiền: Chưa thanh toán, Đã thanh toán, Đã hoàn tiền, hoặc Thanh toán khi nhận hàng. Nút **Thanh toán** chỉ hiện với đơn `bank_transfer` hoặc `ewallet` chưa trả. Đơn COD không có nút đó. Màn chi tiết đọc một đơn. Hủy chỉ khi badge còn Chờ xác nhận, qua `POST /store/orders/:id/cancel`. Hủy vận đơn khi đơn còn `pending` thì badge về Chờ xác nhận. `returned` hiện Đã trả hàng, `partially_returned` hiện Trả một phần. Khi `payment_status` hoặc `mock_payment_status` là `refunded`, nhãn tiền là Đã hoàn tiền. App chưa map `pending_refund`. Chi tiết đơn hiện mã vận đơn và link theo dõi sau khi ship, và ghi badge trả, nhãn tiền và các field đó vào snapshot để đọc khi mất mạng.

Chi tiết đơn đã giao gọi `GET /store/orders/:id/returns` khi có mạng. Đủ điều kiện thì hiện form **Yêu cầu trả hàng**: combo trả cả dòng, món finder chọn số lượng từ 0 đến phần còn lại, bắt buộc tick còn tem và chưa dùng, ghi chú tối đa 500 ký tự. Gửi bằng `POST /store/orders/:id/returns`. Backend hiện bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản; form app chưa có ba ô này nên gửi trả từ app sẽ bị từ chối cho đến khi làm form STK. Sau khi gửi, app tải lại đơn từ server và ghi đè snapshot. Đơn chờ xác nhận, đã xác nhận hoặc đang giao thì ẩn form khi chưa đủ điều kiện. Các trường hợp đã giao hoặc đã trả mà không đủ điều kiện thì hiện câu `reason` tiếng Việt. Mất mạng thì không gọi GET điều kiện trả và không gửi POST; vẫn hiện badge và nhãn đã lưu. Bảng xác nhận trượt từ dưới dùng `@expo/ui`, có nút giữ đơn và nút xác nhận hủy.

## 4. Khác với web

| Việc | Web | App |
| --- | --- | --- |
| Mất mạng | Trang cần server không có bản đọc | Đọc snapshot SQLite đã tải |
| JWT | SDK lưu trên trình duyệt | `expo-secure-store` |
| Mã giỏ | `localStorage` | SQLite `cart_id` |
| Xem trước giảm 10% | Lấy từ giỏ server | Tab bộ còn tính tạm trên máy |
| Món hết hàng trong bộ | Không chọn được | Không chọn được |
| Hóa đơn VAT | Không có form | Không có form |
| Thanh toán giả lập | Trang `/pay/mock` ngay trên web | Mở trang web bằng trình duyệt |
| Đặt lại mật khẩu | Có trang `/account/reset-password` | Chỉ có màn quên mật khẩu |
| Thông báo đẩy | Không có | Không có |

## 5. Đối chiếu giao diện và kiểm tra ngày 10/12/2026

Khung, bố cục và ngôn ngữ thiết kế theo [bảng màn hình](./previews/mobile-screen-previews.html) và [prototype tương tác](./previews/mobile-shell.html). Nội dung, dữ liệu và nghiệp vụ theo các trang storefront tương ứng. Nhãn trong preview phân biệt màn trong app, trạng thái của một màn và trang mở trên web; reset mật khẩu và thanh toán giả lập vẫn mở trên web.

- Đã đồng bộ header, năm tab, thẻ sản phẩm, bộ lọc, chi tiết sản phẩm/combo, quiz và kết quả Gear-Finder, giỏ, checkout, xác nhận, đơn hàng và các màn tài khoản.
- TypeScript và lint mobile đã chạy qua; lint còn 19 cảnh báo quy tắc Medusa về `Error`, không có lỗi.
- Prototype đã qua 16 kiểm tra tương tác, gồm bộ lọc, đổi món, mất mạng, điều khoản, đặt hàng, thanh toán và hủy đơn.
- Pixel 7 đã kiểm tra catalog thực; các thao tác tài khoản, giỏ, đặt COD, lỗi phí giao, snapshot mất mạng và hủy đơn dùng server fixture local, không ghi đơn lên cửa hàng thật.
- Kiểm tra còn dở từ phiên trước đã hoàn tất: đơn chuyển khoản fixture 455.000 đ mở Chrome từ app, xác nhận thanh toán, quay lại app tự hiện Đã thanh toán, ẩn QR và nút mở trang, giữ badge Chờ xác nhận. Đây là kiểm tra vòng đời màn hình với API fixture; không thay thế kiểm thử backend thanh toán.
