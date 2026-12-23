# Tài khoản khách và thanh toán SePay

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Route của khách đã đăng nhập còn gửi JWT mà SDK lưu sau khi đăng nhập. Storefront ghi đây là website đồ án, không phải cửa hàng thương mại. Trạng thái tiền nằm trong metadata của đơn, không có bảng riêng.

Đăng ký, đăng nhập, hồ sơ, một địa chỉ mặc định và lịch sử đơn dùng khách Medusa. Storefront không có cổng admin. Quản trị vẫn ở Medusa Admin.

Đăng ký gọi `sdk.auth.register` với `emailpass`, tạo customer, rồi đăng nhập. Email được đưa về chữ thường. Hồ sơ sửa tên và số điện thoại Việt Nam. Địa chỉ mặc định chỉ giữ một địa chỉ giao hàng, map cùng quy tắc với checkout.

Đăng nhập Google trên web: trang đăng nhập và đăng ký gọi `sdk.auth.login("customer", "google")`. Google trả về `/account/google/callback`. Trang đó gọi `sdk.auth.callback`. Nếu JWT chưa có `actor_id`, storefront tạo customer từ email Google. Nếu email đã thuộc customer đăng ký bằng mật khẩu, storefront gọi `POST /auth/link` rồi `sdk.auth.refresh`. `POST /auth/link` lấy email từ auth identity, không nhận email từ body. Admin không bật Google. App dùng cùng Google provider, callback web và `POST /api/mobile-google` để bắt đầu, hoàn tất và đổi mã một lần. Mã OAuth chỉ trả cho app sau khi kiểm tra verifier; JWT do Medusa cấp và lưu trong SecureStore. Relay lưu trạng thái tạm trong tiến trình Next (5 phút), mỗi mã chỉ đổi được một lần. Deep link chỉ chứa state, không chứa mã OAuth hay JWT. Google thật cần client và callback HTTPS/local đã đăng ký. Với Expo Go, link quay về app lấy địa chỉ Metro và scheme exp. Bản native release dùng scheme peakgear. Android cũng có thể đóng trình duyệt khi callback hoàn tất để app đổi mã.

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

Quên mật khẩu dùng luồng reset của Medusa. Subscriber `auth.password_reset` gửi mail chứa link `/account/reset-password?token=...&email=...`. Nếu SMTP lỗi, link vẫn in ra log backend. Trang đó gọi `sdk.auth.updateProvider` bằng token trong link.

## `POST /auth/link`

Header: `Authorization: Bearer` JWT Google chưa gắn customer (`allowUnregistered`). Không gửi body.

Response `200`:

```json
{ "customer_id": "cus_..." }
```

Route từ chối khi JWT đã có `actor_id`. Workflow đọc email từ `user_metadata` của identity Google, tìm customer `has_account = true`, rồi gắn `customer_id` vào identity.

Mail đơn hàng gửi từ backend khi đặt hàng, SePay ghi đã trả, hủy đơn, admin ship, khách gửi trả, kho nhận hàng trả, và admin bấm đã hoàn tiền. Thiếu cấu hình SMTP hoặc đơn không có email thì bỏ gửi. Lỗi SMTP không làm hỏng các bước đó.

Checkout web và app có `cod` và `bank_transfer`. App cũng dùng VietQR, hỏi lại trạng thái và đếm ngược khi mở chi tiết. COD không có mã QR. Chuyển khoản tạo đơn ngay, ghi `payment_status=pending`, `payment_code` dạng `PG` cộng `display_id` pad 8 số, và `payment_expires_at` sau 10 phút. Trang xác nhận và chi tiết đơn gọi `GET /store/orders/:id/payment` để lấy QR VietQR. Trong 10 phút, danh sách đơn vẫn mở lại được QR. Chỉ `POST /hooks/sepay` mới ghi `payment_status=paid`. Hết hạn chưa trả thì job hủy đơn và trả tồn. Khách không tự bấm đã thanh toán.

```mermaid
sequenceDiagram
  participant Khách
  participant Web
  participant API as Store API
  participant SePay
  Khách->>Web: Đặt hàng chuyển khoản
  Web->>API: cart.complete
  API-->>Web: Đơn pending
  Web->>API: GET /store/orders/:id/payment
  API-->>Web: QR VietQR và hạn 10 phút
  Khách->>SePay: Quét QR chuyển khoản
  SePay->>API: POST /hooks/sepay
  API-->>Web: payment_status paid
```

Lịch sử đơn web và app hiện một nhãn tiền tách khỏi badge giao hàng:

| `payment_method` | `payment_status` | Nhãn |
| --- | --- | --- |
| `cod` | không dùng | Thanh toán khi nhận hàng |
| `bank_transfer` | `paid` | Đã thanh toán |
| `bank_transfer` | khác `paid` hoặc chưa có | Chưa thanh toán |
| bất kỳ | `pending_refund` | Chờ hoàn tiền |
| bất kỳ | `refunded` | Đã hoàn tiền |

Web và app đọc `payment_status` trước, giữ hỗ trợ đơn cũ có `mock_payment_status`. Đơn mới không ghi cờ mock.

Hủy đơn chuyển khoản đã `paid` bắt buộc gửi ngân hàng, số tài khoản và tên chủ tài khoản. Server lưu STK, hủy đơn, trả tồn, ghi `payment_status = pending_refund` và `refund_amount` bằng tổng đơn. COD và chuyển khoản chưa trả hủy không cần STK. Admin xem STK trên đơn, chuyển khoản tay, rồi gọi `POST /admin/orders/:id/refund` để ghi `refunded`.

## `GET /store/orders/:id/payment`

Header: `x-publishable-api-key` và JWT của đúng khách sở hữu đơn.

Response `200` khi còn hạn:

```json
{
  "paid": false,
  "expired": false,
  "amount": 879000,
  "code": "PG00000042",
  "qr_url": "https://vietqr.app/img?acc=...&bank=MSB&amount=879000&des=PG00000042",
  "bank_code": "MSB",
  "account_number": "...",
  "account_name": "...",
  "expires_at": "2026-12-20T14:10:00.000Z"
}
```

COD trả lỗi "Đơn này thanh toán khi nhận hàng." Đơn không tồn tại hoặc không thuộc khách trả "Không tìm thấy đơn hàng." Hết hạn thì `expired` là `true` và không còn QR.

## `POST /hooks/sepay`

Không dùng JWT. Header `Authorization: Apikey ...` phải khớp `SEPAY_API_KEY`. Body là payload SePay. Route chỉ nhận `transferType=in`, khớp `code`, đúng tổng đơn, đơn còn hạn và chưa trả. Trùng `id` giao dịch thì không ghi lại. Thành công trả HTTP 200:

```json
{ "success": true }
```
