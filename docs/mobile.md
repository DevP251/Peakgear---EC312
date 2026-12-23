# Ứng dụng di động (EC402)

Tài liệu này mô tả kiến trúc, tính năng và đặc tả của `apps/mobile`. Cách chạy trên máy ảo Android nằm ở [README.md](../README.md) và [apps/mobile/README.md](../apps/mobile/README.md). App dùng cùng Store API với web. Hợp đồng request và response nằm ở [docs/feature](./feature). Kiến trúc web nằm ở [docs/web.md](./web.md).

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request `/store/*` gửi `x-publishable-api-key`. Máy ảo không gọi `localhost`. URL backend lấy từ `EXPO_PUBLIC_MEDUSA_BACKEND_URL`, mặc định `http://10.0.2.2:9000`. Link chính sách và callback Google dùng `EXPO_PUBLIC_STOREFRONT_URL`, mặc định `http://10.0.2.2:3000`. Khi chạy Docker local, dùng API `http://10.0.2.2:8081`, web `http://10.0.2.2:8080` và publishable key của PostgreSQL Docker.

## 1. Kiến trúc

App là Expo Router và React Native, chạy trên Android. Route chỉ khai báo màn. Nội dung màn nằm trong `src/screens`. Gọi API và cache nằm trong `src/lib`.

```mermaid
flowchart TD
  ui["Màn hình"] --> providers["Auth, Network, Catalog, Cart"]
  providers --> sdk["@medusajs/js-sdk"]
  providers --> sqlite["expo-sqlite: product_cache"]
  providers --> secure["expo-secure-store: JWT và mã khách"]
  sdk --> api["Medusa Store API"]
  ui --> browser["Trình duyệt máy: đăng nhập Google và trang chính sách web"]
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

Việc cần server, và bị tắt khi mất mạng: thêm giỏ, sửa số lượng, xóa dòng, đặt hàng, hủy đơn, kiểm tra thanh toán, sửa hồ sơ, đổi mật khẩu, gửi nhận xét và gửi yêu cầu trả hàng.

## 3. Tính năng

Luật tiền, nhóm trang bị, bộ giảm 10%, combo, phí giao và metadata đơn giống web. Phần dưới chỉ ghi cách app thực hiện luật đó.

### 3.1. Xem hàng và combo

Trang chủ, danh mục, chi tiết sản phẩm và chi tiết combo đọc catalog trong bộ nhớ. Catalog được nạp từ SQLite trước, rồi `GET /store/products` và danh sách combo ghi đè khi có mạng. Kéo để tải lại trên trang chủ gọi lại server.

Danh mục lọc, sắp xếp và tìm trên mảng đã tải. Có sort đánh giá theo điểm thật từ `GET /store/reviews/summaries`. Panel bên phải cho chọn bộ sưu tập, khoảng giá, thương hiệu và chỉ còn hàng; thay đổi chỉ có hiệu lực khi bấm Áp dụng. Thẻ sản phẩm nhiều biến thể mở chi tiết để chọn phân loại trước khi thêm giỏ. Combo là một sản phẩm `metadata.kind = "combo"`, một dòng giá cố định, không đổi thành phần và không vào quiz.

Màn chi tiết sản phẩm và combo hiện điểm trung bình, hai nhận xét đầu và nút **Xem thêm** / **Thu gọn nhận xét**. Mỗi dòng sản phẩm trên chi tiết đơn đã giao gọi GET quyền nhận xét; hiện nút **Nhận xét** hoặc badge **Đã nhận xét**. Form gửi 1–5 sao, nội dung tùy chọn tối đa 1000 ký tự. Sau gửi, app cập nhật badge, cache nhận xét và điểm catalog. Mất mạng thì đọc `reviews:<productId>` đã lưu và không gửi được.

### 3.2. Gear-Finder

Quiz và bộ lọc nằm trong `src/lib/finder.ts`. Câu hỏi không gọi API riêng. Kết quả lọc trên catalog đang có trong máy.

Tab bộ chỉ hiện từ 3 nhóm. Mỗi nhóm mặc định món còn hàng, rồi giá `vnd` cao nhất. Bộ hiển thị thành danh sách dọc; nút Đổi món mở các lựa chọn trong cùng nhóm, mỗi lần mở một nhóm. Món hết hàng vẫn hiển thị nhưng không chọn được. Lựa chọn được giữ khi chuyển giữa hai tab kết quả.

Tab bộ tính tạm giảm 10% trên máy để khách xem trước. Số này chưa phải giá giỏ. Thêm bộ vẫn gọi `POST /store/carts/:id/bundles`. Giỏ chỉ nhận adjustment `finder-bundle` do server ghi.

### 3.3. Giỏ và đặt hàng

Giỏ mở lấy bằng `GET /store/customers/me/cart` của khách đang đăng nhập. Chưa đăng nhập thì nút thêm giỏ mở màn đăng nhập và quay lại chỗ đang xem. Giỏ không tăng. Tạo giỏ mới thì `transferCart` ngay, rồi mới thêm dòng. Không gọi `transferCart` trên mã còn trong SQLite lúc đăng nhập. `customer_id` khác khách đang đăng nhập thì bỏ mã đó.

Ba loại dòng giống web: món lẻ, bộ `bundle_source = "finder"`, combo một dòng không giảm 10%.

Khách không chọn cách giao. Giỏ có lều, gậy, hoặc combo có thành phần nhóm `shelter` thì phí cồng kềnh 55.000 đ. Giỏ còn lại là 35.000 đ, hoặc 0 khi tổng hàng sau giảm finder từ 500.000 đ.

Màn đặt hàng điền sẵn địa chỉ Việt Nam và số điện thoại từ hồ sơ. Có ghi chú đơn. Cách trả tiền là `cod` hoặc `bank_transfer`, ghi vào `metadata.payment_method`. Checkbox điều khoản mặc định chưa tích. Link điều khoản mở trang chính sách của web. App không có form hóa đơn VAT.

Đặt hàng gắn đúng option giao, mở payment session `pp_system_default` và hoàn tất giỏ. VAT 8% chỉ là dòng giải thích, không cộng vào tổng.

Màn xác nhận hiện mã đơn, dòng hàng, phí giao và tổng. COD không có QR. Chuyển khoản gọi `GET /store/orders/:id/payment`, hiện VietQR, số tiền, nội dung chuyển khoản và đếm ngược 10 phút. App hỏi lại trạng thái 5 giây/lần khi màn đơn đang mở, ẩn mã khi đã trả, hết hạn, bị hủy hoặc mất mạng. Có thể mở lại từ lịch sử đơn. Chỉ webhook SePay ghi đã thanh toán. Badge giao hàng độc lập với nhãn tiền.

### 3.4. Tài khoản và đơn hàng

Đăng nhập và đăng ký dùng Medusa Auth `emailpass`, email chữ thường, cùng luật mật khẩu với web. App có nút đăng nhập Google ở màn đăng nhập và đăng ký. App dùng cùng Medusa Google provider và callback web, sau đó trao đổi mã xác thực một lần qua `/api/mobile-google` và lưu JWT vào SecureStore. Google thật đã được kiểm thử trên Pixel 7 bằng cấu hình OAuth Web. Expo Go dùng deep link exp theo Metro; bản release dùng scheme peakgear. Callback web chuyển về app rồi app đổi mã một lần. Đăng xuất xóa JWT. Quên mật khẩu gọi luồng reset của Medusa. Link đặt lại gửi qua mail và mở trang web. App không có màn đặt lại mật khẩu.

Tab Tài khoản khi đã đăng nhập hiện tên và mở hồ sơ. Hồ sơ sửa tên, số điện thoại Việt Nam và một địa chỉ giao mặc định, ghi lên khách Medusa. Đổi mật khẩu gọi `POST /store/customers/me/password`.

Tab Đơn hàng liệt kê đơn của đúng khách, có bộ lọc trạng thái. Mỗi đơn có badge giao hàng và một nhãn tiền gồm Chưa thanh toán, Đã thanh toán, Chờ hoàn tiền, Đã hoàn tiền hoặc Thanh toán khi nhận hàng. Nút **Thanh toán** chỉ hiện với đơn chuyển khoản chưa trả, chưa hủy. Đơn COD không có nút đó. Màn chi tiết đọc một đơn. Hủy chỉ khi badge còn Chờ xác nhận, qua `POST /store/orders/:id/cancel`. Hủy vận đơn khi đơn còn `pending` thì badge về Chờ xác nhận. `returned` hiện Đã trả hàng, `partially_returned` hiện Trả một phần. Khi khách đã gửi yêu cầu trả và kho chưa nhận, badge là **Đã yêu cầu trả hàng** và form trả không hiện lại. Mapper đọc `payment_status` trước, dùng `mock_payment_status` cho đơn cũ. Nhãn hoàn tiền ưu tiên kể cả COD. Khi fulfillment vẫn Delivered, số lượng đã nhận trả từ `items.detail.return_received_quantity` quyết định badge Đã trả hàng hoặc Trả một phần. Chi tiết đơn hiện mã vận đơn và link theo dõi sau khi ship, và ghi badge trả, nhãn tiền và các field đó vào snapshot để đọc khi mất mạng.

Chi tiết đơn đã giao gọi `GET /store/orders/:id/returns` khi có mạng. Đủ điều kiện thì hiện nút **Trả hàng**; bấm mở form: combo trả cả dòng, món finder chọn số lượng từ 0 đến phần còn lại, bắt buộc tick còn tem và chưa dùng, ghi chú tối đa 500 ký tự. Gửi bằng `POST /store/orders/:id/returns`. Form app bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản, gửi cùng yêu cầu. Sau khi gửi, form đóng, nút tắt, app hiện Đã yêu cầu trả hàng rồi tải lại đơn từ server và ghi đè snapshot. Đơn chờ xác nhận, đã xác nhận hoặc đang giao thì ẩn form khi chưa đủ điều kiện. Nếu không còn dòng có số lượng được trả thì ẩn form. Các trường hợp đã giao hoặc đã trả mà không đủ điều kiện thì hiện câu `reason` tiếng Việt. Mất mạng thì không gọi GET điều kiện trả và không gửi POST; vẫn hiện badge và nhãn đã lưu. Bảng xác nhận hủy trượt từ dưới dùng `@expo/ui`, có nút giữ đơn và nút xác nhận hủy. Khi hủy đơn chuyển khoản đã trả, hộp thoại bắt buộc tài khoản nhận hoàn tiền. COD và chuyển khoản chưa trả gửi body rỗng.

## 4. Khác với web

| Việc | Web | App |
| --- | --- | --- |
| Mất mạng | Trang cần server không có bản đọc | Đọc snapshot SQLite đã tải |
| JWT | SDK lưu trên trình duyệt | `expo-secure-store` |
| Mã giỏ | `localStorage` | SQLite `cart_id` |
| Xem trước giảm 10% | Lấy từ giỏ server | Tab bộ còn tính tạm trên máy |
| Món hết hàng trong bộ | Không chọn được | Không chọn được |
| Hóa đơn VAT | Không có form | Không có form |
| Thanh toán online | SePay/VietQR, API trạng thái, hạn 10 phút | Cùng API và hạn 10 phút |
| Nhận xét | Hai nhận xét đầu và Xem thêm; viết tại chi tiết đơn | Cùng luồng, đọc cache khi mất mạng |
| Trả hàng | Nút mở form, bắt buộc STK | Cùng luồng |
| Hoàn tiền | Đọc `payment_status` và hiện Chờ hoàn tiền/Đã hoàn tiền | Cùng nhãn; lưu snapshot |
| Đăng nhập Google | Callback web | Mở trình duyệt, trao đổi mã qua web, lưu JWT SecureStore |
| Đặt lại mật khẩu | Có trang `/account/reset-password` | Chỉ có màn quên mật khẩu |
| Thông báo đẩy | Không có | Không có |

Tiến độ kiểm thử và bàn giao được theo dõi ở [PLAN.md, mục 15](./PLAN.md#15-mobile--đồng-bộ-nhận-xét-trả-hàng-và-hoàn-tiền), cùng các mục 9b, 10 và 14.

## 5. Đối chiếu giao diện và kiểm tra ngày 10/12/2026

Khung, bố cục và ngôn ngữ thiết kế theo [bảng màn hình](./previews/mobile-screen-previews.html) và [prototype tương tác](./previews/mobile-shell.html). Nội dung, dữ liệu và nghiệp vụ theo các trang storefront tương ứng. Nhãn trong preview phân biệt màn trong app, trạng thái của một màn và trang mở trên web; tại thời điểm kiểm tra, reset mật khẩu và thanh toán giả lập mở trên web.

- Đã đồng bộ header, năm tab, thẻ sản phẩm, bộ lọc, chi tiết sản phẩm/combo, quiz và kết quả Gear-Finder, giỏ, checkout, xác nhận, đơn hàng và các màn tài khoản.
- TypeScript và lint mobile đã chạy qua; lint còn 19 cảnh báo quy tắc Medusa về `Error`, không có lỗi.
- Prototype đã qua 16 kiểm tra tương tác, gồm bộ lọc, đổi món, mất mạng, điều khoản, đặt hàng, thanh toán và hủy đơn.
- Pixel 7 đã kiểm tra catalog thực; các thao tác tài khoản, giỏ, đặt COD, lỗi phí giao, snapshot mất mạng và hủy đơn dùng server fixture local, không ghi đơn lên cửa hàng thật.
- Kiểm tra còn dở từ phiên trước đã hoàn tất: đơn chuyển khoản fixture 455.000 đ mở Chrome từ app, xác nhận thanh toán, quay lại app tự hiện Đã thanh toán, ẩn QR và nút mở trang, giữ badge Chờ xác nhận. Đây là kiểm tra vòng đời màn hình với API fixture; không thay thế kiểm thử backend thanh toán.

## 6. Kiểm tra ngày 22/12/2026

Docker PostgreSQL local và Pixel 7/Expo Go. TypeScript mobile và storefront qua, build Docker backend/storefront thành công. Android đã kiểm tra đăng nhập, nút Google, nhận xét từ chi tiết đơn, mở form trả hàng, kiểm tra STK bắt buộc, gửi trả, badge yêu cầu trả/đã trả và nhãn hoàn tiền. Mất mạng vẫn đọc được đơn và nhận xét SQLite, nút hủy bị vô hiệu hóa. Bật lại mạng tải được đơn mới.

Store/Admin API local đã kiểm tra checkout COD, VietQR và webhook SePay với cấu hình thử, hủy đơn chuyển khoản đã trả, trả hàng, nhận một phần, từ chối toàn bộ và hoàn tiền. Bốn suite unit test chạy trong Docker qua 40/40. Relay Google đã thử đổi mã một lần, sai verifier bị từ chối. Kiểm thử bổ sung dùng cấu hình Web thật: Google đăng nhập thành công, mở lại app vẫn giữ phiên trong SecureStore. VietQR trả ảnh hợp lệ; Android xác nhận tải ảnh thành công, đơn hết hạn không còn QR. Không thực hiện chuyển tiền thật; webhook đã kiểm thử trước bằng dữ liệu giả local. Cấu hình thử được dùng tạm thời.
