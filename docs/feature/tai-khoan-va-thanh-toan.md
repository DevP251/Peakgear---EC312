# Tài khoản khách và thanh toán giả lập

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Route của khách đã đăng nhập còn gửi JWT mà SDK lưu sau khi đăng nhập. Storefront ghi đây là website đồ án, không phải cửa hàng thương mại. Cờ thanh toán giả lập nằm trong metadata của đơn, không có bảng riêng.

Đăng ký, đăng nhập, hồ sơ, một địa chỉ mặc định và lịch sử đơn dùng khách Medusa. Storefront không có cổng admin. Quản trị vẫn ở Medusa Admin.

Đăng ký gọi `sdk.auth.register` với `emailpass`, tạo customer, rồi đăng nhập. Email được đưa về chữ thường. Hồ sơ sửa tên và số điện thoại Việt Nam. Địa chỉ mặc định chỉ giữ một địa chỉ giao hàng, map cùng quy tắc với checkout.

Đổi mật khẩu khi đang đăng nhập không đi qua `sdk.auth.updateProvider` bằng token đăng nhập. Storefront gọi route riêng. Route kiểm tra mật khẩu hiện tại, rồi đổi mật khẩu với `entity_id` là email chữ thường. Mật khẩu mới dài ít nhất 8 ký tự, có chữ và số, và phải khác mật khẩu hiện tại.

## `POST /store/customers/me/password`

Header: `x-publishable-api-key`. Handler đọc khách từ auth context, nên request phải là phiên khách đang đăng nhập.

Body:

```json
{
  "current_password": "mat-khau-hien-tai",
  "password": "MatKhauMoi1"
}
```

Response `200`:

```json
{ "changed": true }
```

Quên mật khẩu dùng luồng reset của Medusa. Subscriber `auth.password_reset` không gửi email. Nó in link `/account/reset-password?token=...&email=...` ra log backend. Trang đó gọi `sdk.auth.updateProvider` bằng token trong link.

Thanh toán giả lập chỉ dành cho `bank_transfer` và `ewallet`. COD không có mã QR và không gọi hai route dưới đây. Sau khi có đơn, trang xác nhận xin một link. Link chứa token ngẫu nhiên. Server chỉ lưu SHA-256 của token trong `metadata.mock_pay_token`, đồng thời ghi `metadata.mock_payment_status = "pending"`. Số tiền trên URL chỉ để hiển thị. Route xác nhận không đọc số tiền từ URL.

Trang `/pay/mock` ghi đây là trang giả lập của đồ án. Nút xác nhận gửi token lên server. Token khớp thì `mock_payment_status` thành `paid` và hash bị xóa. Gọi lại link khi đơn đã trả thì không phát token mới. Token cũ sau khi đã thanh toán hoặc sau khi link bị phát lại sẽ bị từ chối. Badge giao hàng không đổi vì cờ tiền nằm riêng.

```mermaid
sequenceDiagram
  participant Khách
  participant Web
  participant API as Store API
  Khách->>Web: Mở trang xác nhận
  Web->>API: POST /store/orders/:id/mock-payment-link
  API-->>Web: URL kèm token
  Web->>Khách: QR và liên kết
  Khách->>Web: Mở /pay/mock và bấm xác nhận
  Web->>API: POST /store/orders/:id/mock-payment
  API-->>Web: paid true
```

Lịch sử đơn hiện một nhãn tiền tách khỏi badge giao hàng:

| `payment_method` | `mock_payment_status` | Nhãn |
| --- | --- | --- |
| `cod` | không dùng | Thanh toán khi nhận hàng |
| `bank_transfer` hoặc `ewallet` | `paid` | Đã thanh toán |
| `bank_transfer` hoặc `ewallet` | khác `paid` hoặc chưa có | Chưa thanh toán |

Đơn online tạo trước khi có cờ này hiện **Chưa thanh toán**. Hủy đơn không xóa cờ đã thanh toán.

## `POST /store/orders/:id/mock-payment-link`

Header: `x-publishable-api-key` và JWT của đúng khách sở hữu đơn. Không có body.

Response `200` khi phát link mới:

```json
{
  "url": "http://localhost:8000/pay/mock?order=order_xxx&token=...&amount=879000",
  "paid": false
}
```

Đơn đã thanh toán:

```json
{ "url": "", "paid": true }
```

COD trả lỗi "Đơn này thanh toán khi nhận hàng." Đơn đã hủy trả "Đơn đã hủy, không thanh toán được." Đơn không tồn tại hoặc không thuộc khách trả "Không tìm thấy đơn hàng."

## `POST /store/orders/:id/mock-payment`

Route này công khai với publishable key. Token trong body là ủy quyền. Không có JWT.

Body:

```json
{ "token": "token-trong-link" }
```

Response `200` lần xác nhận đầu:

```json
{ "paid": true, "already": false }
```

Bấm lại sau khi đã thanh toán, kể cả khi hash đã xóa:

```json
{ "paid": true, "already": true }
```

Token không khớp hoặc link đã bị phát lại trả "Link thanh toán không còn dùng được."
