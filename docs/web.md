# Web Storefront (EC312)

Tài liệu này mô tả kiến trúc, tính năng và đặc tả của `apps/storefront`. Cách cài đặt và chạy nằm ở [README.md](../README.md). Hợp đồng request và response nằm ở [docs/feature](./feature). App di động dùng cùng Store API, mô tả ở [docs/mobile.md](./mobile.md).

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi `x-publishable-api-key`. Route của khách đã đăng nhập còn gửi JWT. Storefront không có cổng admin. Footer ghi đây là website đồ án môn học, không phải cửa hàng thương mại.

## 1. Kiến trúc

Storefront là ứng dụng Next.js App Router. Trang xem hàng là Server Component: server Next gọi Medusa rồi render HTML. Giỏ, đăng nhập, quiz và đặt hàng là Client Component vì cần trạng thái trên trình duyệt.

```mermaid
flowchart TD
  browser["Trình duyệt"] --> pages["Next.js App Router"]
  pages --> server["Server Component: trang chủ, danh mục, chi tiết, combo, quiz"]
  pages --> client["Client Component: giỏ, tài khoản, checkout, kết quả quiz"]
  server --> sdk["@medusajs/js-sdk"]
  client --> sdk
  sdk --> api["Medusa Store API"]
  server --> filter["Lọc Gear-Finder trên mảng catalog"]
  filter --> client
  client --> storage["localStorage: mã giỏ và JWT. sessionStorage: câu quiz và snapshot đơn"]
```

Ba lớp trong `src/`:

| Lớp | Vai trò |
| --- | --- |
| `src/app` | Route. Trang xem hàng fetch trên server. Trang có tương tác gắn `'use client'` |
| `src/components` | Giao diện: layout, sản phẩm, combo, finder, giỏ, checkout, tài khoản |
| `src/lib` | SDK, map sản phẩm, lọc quiz, giỏ và tài khoản |

`src/lib/api/sdk.ts` tạo client với `NEXT_PUBLIC_MEDUSA_BACKEND_URL` và `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`, auth kiểu `jwt`. `src/lib/api/index.ts` xuất `storeApi`. Danh mục và combo đi qua `live-catalog.ts` và `live-combos.ts`. `mock-adapter.ts` chỉ còn hàm lọc, câu hỏi quiz và cộng tổng từ số giỏ đã có. File này không phải nguồn danh mục. `src/mocks/catalog.json` chỉ để script seed của backend đọc.

Layout gốc bọc toàn bộ trang bằng `AuthProvider` và `CartProvider`, rồi gắn header, footer, ngăn giỏ và toast.

## 2. Trạng thái trên trình duyệt

Server Next giữ một promise catalog trong tiến trình. Lần tải đầu gọi `GET /store/products`, mỗi trang 50 sản phẩm, các trang sau chạy cùng lúc và mỗi đợt tối đa 4 request. Các lần render sau trong cùng tiến trình dùng lại mảng đó. Điểm nhận xét được gắn sau cache này, bằng `GET /store/reviews/summaries`, để nhận xét mới hiện mà không phải xóa catalog. Refresh trang quiz vẫn đúng vì server gửi lại mảng cùng query trên URL.

Trình duyệt giữ bốn thứ:

| Chỗ | Khóa | Nội dung |
| --- | --- | --- |
| `localStorage` | `peakgear-medusa-cart-id` | Mã giỏ của phiên hiện tại |
| Bộ nhớ SDK | JWT | Phiên khách sau đăng nhập |
| `sessionStorage` | `pg_finder_answers` | Câu trả lời quiz của tab hiện tại |
| `sessionStorage` | `pg_google_return_to` | Trang quay lại sau đăng nhập Google |
| `sessionStorage` | `pg_order_<id>` và `pg_last_order` | Snapshot đơn vừa đặt, để trang xác nhận đọc lại |

Đổi tài khoản thì xóa mã giỏ đang nhớ, rồi gọi `GET /store/customers/me/cart`. Không gọi `transferCart` trên mã còn sót lúc đăng nhập. Tạo giỏ mới thì `transferCart` gắn `customer_id` ngay. Checkout gọi lại `transferCart`.

Web không có bản đọc khi mất mạng. Mất kết nối tới Medusa thì trang cần server không ra dữ liệu mới.

## 3. Tính năng

### 3.1. Xem hàng và combo

Xem hàng không cần đăng nhập.

| Route | Việc |
| --- | --- |
| `/` | Trang chủ: sản phẩm nổi bật và combo |
| `/collections`, `/collections/[handle]` | Danh mục, lọc, sắp xếp, tìm kiếm |
| `/products/[handle]` | Chi tiết sản phẩm và biến thể |
| `/bundles/[handle]` | Combo giá cố định, không đổi thành phần |

Sản phẩm thường vào danh mục khi `metadata.gear_group` thuộc một trong mười nhóm: `backpack`, `footwear`, `clothing`, `wearable_accessory`, `tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`. Combo có `metadata.kind = "combo"` và thành phần trong `metadata.components`. Combo không vào danh mục lẻ và không vào Gear-Finder. Bốn combo seed: Day-Hike, Trekking, Chinh Phục, Cắm Trại.

Điểm sao lấy từ `GET /store/reviews/summaries` sau khi catalog đã cache trong tiến trình. Thẻ, trang chi tiết và sort **Được đánh giá cao** chỉ hiện điểm khi có nhận xét thật. Trang sản phẩm và trang combo gọi `GET /store/products/:id/reviews`, hiện điểm trung bình và hai nhận xét đầu; **Xem thêm** mở hết danh sách, **Thu gọn nhận xét** thu lại. Không có form viết nhận xét trên trang chi tiết. JSON-LD `AggregateRating` chỉ gắn khi `reviewCount` lớn hơn 0.

Năm trang chính sách tĩnh nằm ở `/policies/[slug]`: `dieu-kien-giao-dich-chung`, `van-chuyen-giao-nhan-kiem-hang`, `doi-tra-hoan-tien`, `bao-hanh`, `bao-ve-thong-tin-ca-nhan`. Nội dung khớp luật đang chạy: COD và SePay, giữ đơn 10 phút, trả hàng 30 ngày, không đổi size, không bảo hành 12–24 tháng, phí giao 35.000 / 55.000 / freeship tiêu chuẩn từ 500.000 đ. Footer và cuối trang chính sách ghi đồ án UIT, lớp EC312.R12, nhóm Peakgear, giảng viên ThS. Trình Trọng Tín. Không có email hay điện thoại nhóm.

### 3.2. Gear-Finder

`/gear-finder` tải catalog một lần trên server và câu hỏi từ mã nguồn, không gọi API quiz. `/gear-finder/results/[id]` lọc trên mảng đó. Đổi câu trả lời hoặc bỏ một tiêu chí không gọi lại Medusa.

Trang kết quả có hai tab:

1. **Sản phẩm lẻ.** Thêm từng món bằng line item thường, không giảm 10%.
2. **Bộ trang bị.** Dưới 3 nhóm thì tab trống. Từ 3 nhóm trở lên, mỗi nhóm mặc định món còn hàng, rồi giá `vnd` cao nhất. **Đổi món** mở danh sách cùng nhóm. Một nhóm mở tại một thời điểm. Bấm ra ngoài hoặc Escape thì đóng. Món hết hàng vẫn hiện và không chọn được. Nhóm chỉ còn một món thì nút tắt.

Thêm cả bộ gọi `POST /store/carts/:id/bundles` với `source: "finder"`. Chưa có JWT thì mở `/account/login` và quay lại trang đang xem. Server từ chối nếu dưới 3 món, biến thể lặp, biến thể đã có trong giỏ, hoặc chưa đủ 3 nhóm `gear_group`. Mỗi món là một dòng, cùng `metadata.bundle_id` và `metadata.bundle_source = "finder"`. Adjustment `finder-bundle` bằng 10% của `unit_price * quantity`, làm tròn số nguyên. Giao diện không tự nhân 10%. Giá sau giảm lấy từ giỏ server trả về.

### 3.3. Giỏ và đặt hàng

`/cart` và ngăn giỏ gom ba loại dòng:

| Dòng | Cách nhận | Giá |
| --- | --- | --- |
| Món lẻ | Line item thường | Giá biến thể, không giảm 10% |
| Bộ Gear-Finder | `bundle_source = "finder"` | Giảm 10% bằng adjustment `finder-bundle` |
| Combo | `metadata.kind = "combo"` | Một dòng, giá cố định, không có `bundle_id` |

Xóa cả bộ bằng từng lần xóa dòng. `POST /store/carts`, `POST /store/carts/:id/line-items` và `POST /store/carts/:id/bundles` đều yêu cầu JWT khách.

`/checkout` có năm bước trên một trang: giao nhận, vận chuyển, thanh toán, xác nhận pháp lý, rồi chuyển sang trang thành công. Checkbox điều khoản mặc định chưa tích. Checkout không có form hóa đơn VAT.

Hệ thống tự chọn cách giao, khách không chọn:

- Giỏ có lều (`tent`), gậy (`pole`), hoặc combo có thành phần `category_group = "shelter"` thì gắn giao cồng kềnh, luôn 55.000 đ.
- Giỏ còn lại gắn giao tiêu chuẩn: 35.000 đ, hoặc 0 khi `item_total` sau giảm finder từ 500.000 đ.

`metadata.payment_method` nhận `cod` hoặc `bank_transfer`. Ghi chú vào `metadata.note`. Checkout không gửi thông tin hóa đơn VAT. Dòng VAT 8% là `Math.round((hàng sau giảm * 8) / 108)` và không cộng vào tổng.

Đặt hàng dùng `pp_system_default` để `cart.complete` tạo đơn. Thành công thì xóa giỏ cục bộ, ghi snapshot vào `sessionStorage` và mở `/checkout/success`. `/order/confirmed` đọc cùng snapshot. Thất bại thì giỏ còn nguyên.

Địa chỉ Việt Nam: `first_name` là họ tên, `address_1` là đường, `address_2` là phường, `city` là tỉnh hoặc thành phố, `province` là quận hoặc huyện, `country_code` là `vn`.

Badge giao hàng không lấy nguyên `order.status`. Tạo vận đơn không biến đơn thành hoàn tất. Hủy vận đơn khi đơn còn `pending` thì badge về Chờ xác nhận. `returned` hiện Đã trả hàng, `partially_returned` hiện Trả một phần. Khi khách đã gửi yêu cầu trả và kho chưa nhận, badge là **Đã yêu cầu trả hàng**. Nếu fulfillment vẫn Delivered sau khi kho nhận, mapper dùng lượng nhận trả trên từng dòng để xác định Đã trả hàng hoặc Trả một phần. Khách hủy được khi badge còn Chờ xác nhận, qua `POST /store/orders/:id/cancel`. Popup do trang vẽ. Xóa cả giỏ vẫn dùng hộp thoại của trình duyệt. Chi tiết đơn hiện mã vận đơn và link theo dõi sau khi ship. Mở hoặc thu chi tiết một đơn không tải lại cả danh sách.

### 3.4. Tài khoản và thanh toán SePay

| Route | Việc |
| --- | --- |
| `/account/login`, `/account/register` | Auth `emailpass`. Email đưa về chữ thường. Có nút **Đăng nhập bằng Google** |
| `/account/google/callback` | Nhận `code` từ Google, lấy JWT khách. Lần đầu tạo customer. Nếu email đã có tài khoản mật khẩu thì `POST /auth/link` gắn identity Google vào customer đó |
| `/account` | Tên, số điện thoại Việt Nam và một địa chỉ mặc định |
| `/account/orders` | Lịch sử đơn của đúng khách, nút hủy, QR chuyển khoản, nút nhận xét trên từng dòng đơn đã giao, và nút trả hàng |
| `/account/forgot-password`, `/account/reset-password` | Quên mật khẩu. Subscriber gửi mail link đặt lại qua Gmail SMTP |

Đổi mật khẩu khi đang đăng nhập gọi `POST /store/customers/me/password`. Mật khẩu mới dài từ 8 ký tự, có chữ và số, khác mật khẩu hiện tại.

Đăng nhập Google chỉ dành cho khách. Admin vẫn dùng `emailpass`. Storefront gọi `sdk.auth.login("customer", "google")`, chuyển sang Google, rồi `/account/google/callback` gọi `sdk.auth.callback`. JWT sau đó dùng cho giỏ và checkout như đăng nhập email.

Backend gửi mail xác nhận khi đặt hàng, mail đã thanh toán khi SePay ghi nhận tiền, mail đã hủy, mail đang giao, mail yêu cầu trả, mail kho nhận hàng trả, và mail đã hoàn tiền. COD không có QR. Nhãn tiền là "Thanh toán khi nhận hàng". Chuyển khoản, sau khi có đơn, gọi `GET /store/orders/:id/payment` để hiện QR VietQR và đếm ngược 10 phút. Lịch sử đơn và chi tiết đơn cũng mở lại QR khi đơn chưa trả và còn hạn. Chỉ webhook SePay mới ghi `payment_status=paid`. Hết hạn thì đơn bị hủy. Cờ tiền không đổi badge giao hàng. Admin không tạo vận đơn khi đơn online chưa `paid`. Hủy đơn chuyển khoản đã trả bắt buộc form STK; web hiện **Chờ hoàn tiền** rồi **Đã hoàn tiền**. Form trả hàng cũng bắt buộc STK. Khi kho nhận hàng hoàn, cờ thành `pending_refund` và web hiện **Chờ hoàn tiền**. Admin bấm đã hoàn tiền thì web hiện **Đã hoàn tiền**. Nhãn này thắng nhãn COD.

Chi tiết đơn đã giao có nút **Nhận xét** bên phải giá của từng dòng. Bấm nút mở form sao và nội dung, gửi `POST /store/products/:id/reviews`. Đã nhận xét thì hiện badge **Đã nhận xét**, không gửi lại. Cuối chi tiết đơn có nút **Trả hàng**. Bấm nút mới mở form. Đơn chờ xác nhận, đã xác nhận hoặc đang giao thì ẩn nút. Hết hạn 30 ngày, đã gửi yêu cầu trả hoặc không còn dòng đủ điều kiện thì vô hiệu hóa nút. Form chọn dòng, tick còn tem và chưa dùng, nhập ngân hàng, số tài khoản và tên chủ tài khoản, rồi gửi `POST /store/orders/:id/returns`. Thiếu STK thì không gửi được. Chỉ hoàn tiền hàng, phí giao không hoàn. Sau khi gửi, form đóng và danh sách đơn được tải lại không hiện loading toàn danh sách; badge đơn là **Đã yêu cầu trả hàng**.

## 4. Admin

Admin dùng Medusa Admin tại `http://localhost:9000/app`. Mở `/app` vào trang **Dashboard** trước. Sidebar đặt Dashboard trên cùng. Trang này hiện KPI 14 ngày, biểu đồ doanh thu và số đơn, cơ cấu thanh toán, tiến độ giao hàng, sản phẩm bán chạy và đơn gần đây. Ô **Yêu cầu trả**, **Chờ hoàn tiền**, **Đã hoàn** mở trang **Trả hàng**. Trang **Combo** giữ nguyên. Danh sách Orders vẫn hiện Fulfillment **Delivered** sau khi giao; widget **Trả hàng cần xử lý** và trang **Trả hàng** lọc đơn cần nhận hàng hoặc hoàn tiền. Chi tiết đơn có widget **Trả hàng**. Widget **Hoàn tiền** trên đơn hiện STK và nút **Đã hoàn tiền**. Đơn đã hủy có nút **Xóa đơn** khi chưa giao và không còn chờ hoàn tiền. `POST /admin/orders/:id/delete` từ chối đơn chưa hủy.

## 5. Việc storefront không làm

Không có module `gear-finder`, không có `POST /store/gear-finder`, không lưu kết quả quiz trên server, không có checklist, và không có thông báo đẩy. Mã giảm 10% của bộ lọc không phải mã khách gõ và không áp cho món lẻ hay combo. Mã giảm công khai của Medusa vẫn áp lên combo như sản phẩm thường khi combo đủ điều kiện của mã.
