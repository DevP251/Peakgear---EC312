# Giỏ hàng và đặt hàng

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Route của khách đã đăng nhập còn gửi JWT mà SDK lưu sau khi đăng nhập. Cách trả tiền và ghi chú nằm trong metadata của đơn, không có bảng riêng.

Xem hàng và làm quiz không cần đăng nhập. Thêm món lẻ, combo hoặc bộ Gear-Finder thì phải có JWT khách. Chưa đăng nhập, nút thêm giỏ mở trang đăng nhập và quay lại trang đang xem. `POST /store/carts`, `POST /store/carts/:id/line-items` và `POST /store/carts/:id/bundles` đều yêu cầu JWT khách. Đặt hàng cũng bắt buộc JWT. `transferCart` chạy lúc tạo giỏ, và checkout gọi lại. `GET /store/customers/me/cart` trả `{ "cart_id": "cart_xxx" }` hoặc `{ "cart_id": null }` cho giỏ chưa hoàn tất của khách đang đăng nhập. Đơn cũ không tự gắn vào tài khoản mới.

Ba loại dòng trong giỏ:

| Dòng | Cách nhận | Giá |
| --- | --- | --- |
| Món lẻ | Line item thường | Giá biến thể, không giảm 10% |
| Bộ Gear-Finder | `bundle_source = "finder"` | Giảm 10% bằng adjustment `finder-bundle` |
| Combo | `metadata.kind = "combo"` | Một dòng, giá cố định, không có `bundle_id` |

Địa chỉ Việt Nam được map như sau: `first_name` là họ tên, `address_1` là số nhà và đường, `address_2` là phường, `city` là tỉnh hoặc thành phố, `province` là quận hoặc huyện, `country_code` là `vn`.

Hệ thống tự gắn một cách giao trước khi hoàn tất giỏ. Khách không chọn radio, trang thanh toán chỉ hiện tên và phí.

- Giỏ có lều (`gear_group` là `tent`), gậy (`pole`), hoặc combo có thành phần nhóm `shelter` thì gắn **Giao hàng cồng kềnh** (`bulky`). Phí luôn 55.000 đ.
- Giỏ còn lại gắn **Giao tiêu chuẩn** (`standard`): 35.000 đ, hoặc 0 khi `item_total` từ 500.000 đ. Ngưỡng tính trên tổng hàng sau giảm của finder.

Cách trả tiền khách chọn trên web và app được ghi vào `metadata.payment_method` gồm `cod` hoặc `bank_transfer`. Ghi chú vào `metadata.note`. Checkout không gửi thông tin hóa đơn VAT. Dòng VAT 8% trên giao diện là `Math.round((hàng sau giảm * 8) / 108)`, chỉ để giải thích. Số này không cộng vào tổng đơn.

Đặt hàng dùng provider `pp_system_default` để Medusa hoàn tất giỏ. Đây không phải cổng VNPay hay MoMo. Thành công thì storefront xóa giỏ cục bộ và mở trang xác nhận với mã đơn Medusa. Thất bại thì giỏ còn nguyên.

```mermaid
sequenceDiagram
  participant Khách
  participant Web
  participant API as Store API
  Khách->>Web: Đặt hàng
  Web->>Web: Thiếu JWT thì dừng
  Web->>API: transferCart
  Web->>API: Cập nhật địa chỉ, email, metadata
  Web->>API: Gắn shipping option
  Web->>API: initiatePaymentSession pp_system_default
  Web->>API: cart.complete
  API-->>Web: Đơn Medusa
```

Badge giao hàng trên lịch sử đơn không lấy nguyên `order.status`. Tạo vận đơn không biến đơn thành hoàn tất. Web và app map theo thứ tự ưu tiên sau:

| Điều kiện | Badge |
| --- | --- |
| Đơn `canceled` hoặc `cancelled` | Đã hủy |
| Vận đơn `returned` | Đã trả hàng |
| Vận đơn `partially_returned` | Trả một phần |
| Có dòng với `return_requested_quantity > return_received_quantity + return_dismissed_quantity` | Đã yêu cầu trả hàng |
| Có lượng nhận trả trên tất cả dòng, đủ số lượng đã mua | Đã trả hàng |
| Có lượng nhận trả, còn hàng chưa được nhận trả | Trả một phần |
| Đơn `completed` hoặc vận đơn `delivered` | Hoàn tất |
| `shipped`, `partially_shipped`, `partially_delivered` | Đang giao hàng |
| `fulfilled`, `partially_fulfilled` | Đã xác nhận |
| Còn lại, kể cả vận đơn `canceled` khi đơn còn `pending` | Chờ xác nhận |

Admin tạo vận đơn trên Medusa Admin. Đơn `bank_transfer` bị từ chối khi `payment_status` chưa `paid`. Đơn COD tạo vận đơn được. Admin hủy vận đơn thì đơn vẫn `pending` và tạo lại vận đơn được. Badge về **Chờ xác nhận**, không thành **Đã hủy**. Khách chỉ hủy được khi badge còn **Chờ xác nhận**: `order.status` là `pending` và không còn vận đơn đang mở.

Chi tiết đơn lấy `fulfillments` cùng `labels.tracking_number` và `labels.tracking_url`. Vận đơn chưa hủy, đã ship, và đã có mã hoặc link thì hiện khối **Vận đơn**. Có `tracking_url` thì mở được. Có `delivered_at` thì hiện ngày giao. Chưa ship thì không hiện khối này.

## `POST /store/orders/:id/cancel`

Header: `x-publishable-api-key` và JWT khách (`session` hoặc `bearer`).

Đơn chuyển khoản đã `paid` gửi body:

```json
{
  "refund_bank_name": "MSB",
  "refund_account_number": "0123456789",
  "refund_account_name": "NGUYEN VAN A"
}
```

COD và chuyển khoản chưa trả không cần body. App và web cùng bắt buộc STK cho đơn chuyển khoản đã trả.

Response `200`:

```json
{ "id": "order_xxx", "canceled": true }
```

Đơn của khách khác, đơn đã có vận đơn mở, hoặc đơn không còn `pending` bị từ chối.
