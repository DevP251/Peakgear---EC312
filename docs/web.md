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

Server Next giữ một promise catalog trong tiến trình. Lần tải đầu gọi `GET /store/products`, mỗi trang 50 sản phẩm, các trang sau chạy cùng lúc và mỗi đợt tối đa 4 request. Các lần render sau trong cùng tiến trình dùng lại mảng đó. Refresh trang quiz vẫn đúng vì server gửi lại mảng cùng query trên URL.

Trình duyệt giữ bốn thứ:

| Chỗ | Khóa | Nội dung |
| --- | --- | --- |
| `localStorage` | `peakgear-medusa-cart-id` | Mã giỏ của phiên hiện tại |
| Bộ nhớ SDK | JWT | Phiên khách sau đăng nhập |
| `sessionStorage` | `pg_finder_answers` | Câu trả lời quiz của tab hiện tại |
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

Năm trang chính sách tĩnh nằm ở `/policies/[slug]`: `dieu-kien-giao-dich-chung`, `van-chuyen-giao-nhan-kiem-hang`, `doi-tra-hoan-tien`, `bao-hanh`, `bao-ve-thong-tin-ca-nhan`.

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

`/checkout` có năm bước trên một trang: giao nhận, vận chuyển, thanh toán và hóa đơn VAT, xác nhận pháp lý, rồi chuyển sang trang thành công. Checkbox điều khoản mặc định chưa tích.

Hệ thống tự chọn cách giao, khách không chọn:

- Giỏ có lều (`tent`), gậy (`pole`), hoặc combo có thành phần `category_group = "shelter"` thì gắn giao cồng kềnh, luôn 55.000 đ.
- Giỏ còn lại gắn giao tiêu chuẩn: 35.000 đ, hoặc 0 khi `item_total` sau giảm finder từ 500.000 đ.

`metadata.payment_method` nhận `cod`, `bank_transfer` hoặc `ewallet`. Ghi chú vào `metadata.note`. Nếu khách xin hóa đơn, metadata còn `vat_company`, `vat_tax_id` và `vat_email`. Dòng VAT 8% là `Math.round((hàng sau giảm * 8) / 108)` và không cộng vào tổng.

Đặt hàng dùng `pp_system_default` để `cart.complete` tạo đơn. Thành công thì xóa giỏ cục bộ, ghi snapshot vào `sessionStorage` và mở `/checkout/success`. `/order/confirmed` đọc cùng snapshot. Thất bại thì giỏ còn nguyên.

Địa chỉ Việt Nam: `first_name` là họ tên, `address_1` là đường, `address_2` là phường, `city` là tỉnh hoặc thành phố, `province` là quận hoặc huyện, `country_code` là `vn`.

Badge giao hàng không lấy nguyên `order.status`. Tạo vận đơn không biến đơn thành hoàn tất. Khách hủy được khi badge còn Chờ xác nhận, qua `POST /store/orders/:id/cancel`. Popup do trang vẽ. Xóa cả giỏ vẫn dùng hộp thoại của trình duyệt.

### 3.4. Tài khoản và thanh toán giả lập

| Route | Việc |
| --- | --- |
| `/account/login`, `/account/register` | Auth `emailpass`. Email đưa về chữ thường |
| `/account` | Tên, số điện thoại Việt Nam và một địa chỉ mặc định |
| `/account/orders` | Lịch sử đơn của đúng khách và nút hủy |
| `/account/forgot-password`, `/account/reset-password` | Quên mật khẩu. Subscriber in link ra log backend, không gửi email |
| `/pay/mock` | Xác nhận thanh toán giả lập bằng token |

Đổi mật khẩu khi đang đăng nhập gọi `POST /store/customers/me/password`. Mật khẩu mới dài từ 8 ký tự, có chữ và số, khác mật khẩu hiện tại.

COD không có QR. Nhãn tiền là "Thanh toán khi nhận hàng". Chuyển khoản và ví, sau khi có đơn, gọi `POST /store/orders/:id/mock-payment-link`. Trang xác nhận hiện QR và liên kết `/pay/mock`. Nút xác nhận gọi `POST /store/orders/:id/mock-payment` với token. Số tiền trên URL không được tin. Cờ `mock_payment_status` không đổi badge giao hàng.

## 4. Việc storefront không làm

Không có module `gear-finder`, không có `POST /store/gear-finder`, không lưu kết quả quiz trên server, không có checklist, và không có thông báo đẩy. Mã giảm 10% của bộ lọc không phải mã khách gõ và không áp cho món lẻ hay combo. Mã giảm công khai của Medusa vẫn áp lên combo như sản phẩm thường khi combo đủ điều kiện của mã.
