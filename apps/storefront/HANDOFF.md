# PeakGear Storefront — Handoff

Hợp đồng nghiệp vụ nằm ở [`docs/PROJECT_SPEC.md`](../../docs/PROJECT_SPEC.md) và [`docs/feature`](../../docs/feature). File này chỉ mô tả storefront đang chạy. Tiền là `vnd`, số nguyên, không nhân 100.

Cập nhật 2026-12-22. Không còn các route `GET /store/gear-finder/config`, `POST /store/gear-finder/preview`, `POST /store/gear-finder/recommendations`, `GET /store/bundles/{handle}` và `POST /store/bundles/{id}/preview`. Không có bảng `product_spec_filters`. Combo không giảm bậc 10/15/20 và khách không đổi thành phần. Phí giao tiêu chuẩn là 35.000 đ, không phải 30.000 đ. Không có giao hỏa tốc.

## Chạy

Từ thư mục gốc repo, package manager là npm:

```bash
npm run storefront:dev
```

Next mở `http://localhost:3000`. Backend Medusa ở `http://localhost:9000`. Admin ở `http://localhost:9000/app`, không có cổng admin trên storefront.

Biến storefront:

```env
NEXT_PUBLIC_MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Mọi request Store API gửi `x-publishable-api-key`. Route của khách đã đăng nhập còn gửi JWT. `STOREFRONT_URL` trong `apps/backend/.env.template` là `http://localhost:3000`, dùng cho link đặt lại mật khẩu và các liên kết web.

`NEXT_PUBLIC_USE_MOCK_DATA` không còn chuyển storefront sang dữ liệu giả. Danh mục, combo, giỏ, đặt hàng và tài khoản luôn đi qua `@medusajs/js-sdk`.

## Luồng dữ liệu

```mermaid
flowchart TD
  browser["Trình duyệt"] --> pages["Next.js App Router"]
  pages --> catalog["GET /store/products"]
  catalog --> filter["Lọc Gear-Finder trên trình duyệt"]
  pages --> cart["Giỏ và đặt hàng qua SDK"]
  pages --> account["Auth khách qua SDK"]
  cart --> bundles["POST /store/carts/:id/bundles"]
  cart --> complete["cart.complete với pp_system_default"]
```

Server Next tải catalog một lần, phân trang, các trang sau chạy cùng lúc, mỗi đợt tối đa 4 request. Quiz và kết quả lọc trên mảng đó, không gọi lại Medusa khi đổi câu trả lời. Hàm lọc nằm trong `src/lib/api/mock-adapter.ts` nhưng đầu vào là sản phẩm Medusa đã map, không phải file JSON local.

Giá sau giảm, phí giao và tồn kho lấy từ giỏ Medusa. Giao diện không tự nhân 10%.

## Route

| Đường dẫn | Việc |
| --- | --- |
| `/` | Trang chủ, sản phẩm nổi bật và combo |
| `/collections`, `/collections/[handle]` | Danh mục |
| `/products/[handle]` | Chi tiết sản phẩm |
| `/bundles/[handle]` | Combo giá cố định |
| `/gear-finder` | Quiz |
| `/gear-finder/results/[id]` | Tab sản phẩm lẻ và tab bộ |
| `/cart` | Giỏ |
| `/checkout` | Đặt hàng, bắt buộc đăng nhập |
| `/checkout/success` | Xác nhận. Checkout ghi snapshot đơn vào `sessionStorage` rồi mở trang này |
| `/account/login`, `/account/register` | Đăng nhập, đăng ký |
| `/account` | Hồ sơ và một địa chỉ mặc định |
| `/account/orders` | Lịch sử đơn, hủy khi còn Chờ xác nhận, QR SePay, nút nhận xét trên từng dòng đơn đã giao, nút trả hàng |
| `/account/forgot-password`, `/account/reset-password` | Quên mật khẩu. Subscriber gửi mail link đặt lại |
| `/policies/[slug]` | Trang chính sách có sẵn trong giao diện. Thông tin pháp nhân và hóa đơn VAT riêng nằm ngoài phạm vi hiện tại |

`/order/confirmed` vẫn render cùng view với `/checkout/success`. Luồng đặt hàng đang mở `/checkout/success`.

## Việc storefront gọi

Chuẩn Medusa, qua `src/lib/api/sdk.ts`, `src/lib/medusa-cart.ts` và `src/lib/medusa-customer.ts`:

- Sản phẩm và region Việt Nam, `vnd`
- Auth `emailpass`, customer, địa chỉ
- Tạo giỏ rồi `transferCart` ngay. Checkout gọi `transferCart` lại. Giỏ đang mở lấy bằng `GET /store/customers/me/cart`. Thêm dòng, gắn shipping option, `initiatePaymentSession` với `pp_system_default`, `cart.complete`
- `sdk.store.order.list` cho lịch sử đơn

Route riêng của Peakgear. Hợp đồng request và response nằm trong `docs/feature`:

| Method | Endpoint | Việc |
| --- | --- | --- |
| `GET` | `/store/customers/me/cart` | Giỏ chưa hoàn tất mới nhất của khách, hoặc `cart_id` null. JWT khách |
| `POST` | `/store/carts/:id/bundles` | Thêm bộ Gear-Finder. Body `source: "finder"` và `items`. JWT khách |
| `POST` | `/store/customers/me/password` | Đổi mật khẩu khi đang đăng nhập |
| `POST` | `/store/orders/:id/cancel` | Hủy khi đơn còn `pending` và chưa có vận đơn mở. Đơn chuyển khoản đã `paid` gửi STK |
| `GET` | `/store/orders/:id/payment` | QR VietQR và hạn 10 phút cho đơn chuyển khoản |
| `GET` | `/store/products/:id/reviews` | Danh sách nhận xét |
| `GET` | `/store/products/:id/reviews/me` | Quyền nhận xét và trạng thái đã nhận xét |
| `GET` | `/store/reviews/summaries` | Điểm trung bình và số nhận xét |
| `POST` | `/store/products/:id/reviews` | Gửi nhận xét sau khi đơn đã giao |
| `GET`/`POST` | `/store/orders/:id/returns` | Điều kiện trả và gửi yêu cầu trả |

`POST /store/carts` và `POST /store/carts/:id/line-items` cũng yêu cầu JWT khách. Chưa đăng nhập thì nút thêm giỏ mở `/account/login`.

## Nghiệp vụ đã chốt

- Nhóm trang bị trong `metadata.gear_group`: `backpack`, `footwear`, `clothing`, `wearable_accessory`, `tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`. Combo có `metadata.kind = "combo"` và không vào Gear-Finder.
- Bộ chỉ hiện khi còn ít nhất 3 nhóm. Mỗi nhóm mặc định món còn hàng, rồi giá cao nhất. Giảm 10% bằng adjustment `finder-bundle` trên từng dòng của bộ.
- Combo là một dòng giá cố định. Mã giảm công khai áp như sản phẩm thường khi combo đủ điều kiện.
- Hệ thống tự gắn giao hàng. Lều, gậy hoặc combo có thành phần `shelter` thì `bulky`, luôn 55.000 đ. Còn lại `standard`: 35.000 đ, hoặc 0 khi `item_total` từ 500.000 đ.
- `metadata.payment_method` là `cod` hoặc `bank_transfer`. Chuyển khoản dùng SePay/VietQR. Dòng VAT 8% chỉ giải thích, không cộng vào tổng.
- Trang sản phẩm và combo hiện hai nhận xét đầu, có Xem thêm/Thu gọn. Form nhận xét nằm bên cạnh từng dòng đủ điều kiện trong chi tiết đơn; đã gửi thì hiện Đã nhận xét.
- Nút Trả hàng mở form trong chi tiết đơn; yêu cầu cần STK, sau gửi thì form đóng và hiện Đã yêu cầu trả hàng.
- Footer ghi đây là website đồ án, không phải cửa hàng thương mại.

## Thư mục chính

```text
src/
├── app/                         route ở bảng trên
├── components/
│   ├── account/                 đăng nhập, hồ sơ, đơn
│   ├── checkout/                đặt hàng, xác nhận, QR SePay
│   ├── finder/                  quiz và kết quả
│   ├── bundle/                  combo
│   ├── cart/                    giỏ
│   ├── product/                 thẻ và chi tiết sản phẩm
│   └── layout/                  header, footer, tìm kiếm
├── lib/
│   ├── api/sdk.ts               client Medusa
│   ├── api/live-catalog.ts      tải catalog, rồi lọc trên mảng đó
│   ├── api/live-combos.ts       combo từ sản phẩm Medusa
│   ├── api/mock-adapter.ts      hàm lọc và vài helper còn lại, không phải nguồn danh mục
│   ├── medusa-cart.ts           giỏ và hoàn tất đơn
│   └── medusa-customer.ts       auth, hồ sơ, đơn, thanh toán SePay
└── config/site-legal.ts         cấu hình giao diện và trang chính sách
```
