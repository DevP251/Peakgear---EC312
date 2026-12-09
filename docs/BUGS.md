# Bug

Tiền vẫn là `vnd`, số nguyên.

## Đã xử lý

Ghi ngày 9/12/2026.

- [x] Giỏ đổi theo tài khoản

Ghi ngày 8/12/2026. Năm mục dưới đã xong. Phần mô tả là hành vi hiện tại, không phải việc còn phải sửa.

- [x] Bỏ tài khoản mẫu
- [x] Hệ thống chọn phương thức vận chuyển
- [x] Hủy đơn dùng popup của trang
- [x] Link thanh toán giả lập mở đúng cổng
- [x] Thêm vào giỏ bắt buộc đăng nhập

## Bỏ tài khoản mẫu

Form đăng nhập không còn khối tài khoản mẫu và không còn nút điền nhanh. Ô email chỉ có placeholder, không điền hộ một tài khoản có sẵn.

## Hệ thống chọn phương thức vận chuyển

Khách không chọn cách giao. Checkout chỉ hiện tên và phí mà hệ thống đã gắn.

| Mã | Tên | Phí |
| --- | --- | --- |
| `standard` | Giao tiêu chuẩn | 35.000 đ, hoặc 0 khi `item_total` từ 500.000 đ |
| `bulky` | Giao hàng cồng kềnh | luôn 55.000 đ |

Giỏ có lều (`gear_group` là `tent`), gậy (`pole`), hoặc combo có thành phần nhóm `shelter` thì gắn `bulky`. Giỏ còn lại gắn `standard`.

```mermaid
flowchart TD
  cart["Giỏ đã có địa chỉ"] --> rule{"Lều, gậy hoặc combo shelter"}
  rule -->|không| standard["Gắn option standard"]
  rule -->|có| bulky["Gắn option bulky"]
  standard --> fee{"item_total từ 500.000 đ"}
  fee -->|có| free["Phí 0"]
  fee -->|chưa| paid["Phí 35.000 đ"]
  bulky --> bulkyFee["Phí 55.000 đ"]
```

## Hủy đơn dùng popup của trang

Nút **Hủy đơn** trong lịch sử đơn mở popup do trang vẽ. Popup nói chỉ hủy được khi đơn còn **Chờ xác nhận**, có nút giữ đơn và nút xác nhận hủy. Không dùng `window.confirm`, `window.alert` hay `window.prompt`.

`POST /store/orders/:id/cancel` chỉ chạy khi badge còn Chờ xác nhận. Đơn của khách khác, đơn đã có vận đơn mở, hoặc đơn không còn `pending` vẫn bị từ chối. Xóa cả giỏ trên trang giỏ vẫn dùng hộp thoại của trình duyệt.

## Link thanh toán giả lập mở đúng cổng

**Mở trang giả lập** trỏ tới `http://localhost:3000/pay/mock`. `STOREFRONT_URL`, mẫu `.env.template` và fallback trong code dùng cổng 3000. Cùng cổng này cho link đặt lại mật khẩu. Token, số tiền trên URL và `POST /store/orders/:id/mock-payment` giữ nguyên.

## Thêm vào giỏ bắt buộc đăng nhập

Xem hàng và làm quiz không cần đăng nhập. Thêm món lẻ, combo và bộ Gear-Finder chỉ chạy khi đã có JWT khách. Chưa đăng nhập, nút thêm giỏ mở `/account/login` và quay lại trang đang xem. Giỏ không tăng.

`POST /store/carts`, `POST /store/carts/:id/line-items` và `POST /store/carts/:id/bundles` yêu cầu JWT khách. Đặt hàng vẫn bắt buộc đăng nhập. JWT cũ bị từ chối thì không xóa token để thử lại như khách vãng lai.

## Giỏ đổi theo tài khoản

Đăng nhập tài khoản nào thì hiện giỏ mở của tài khoản đó. `GET /store/customers/me/cart` trả `cart_id` của giỏ chưa hoàn tất mới nhất, hoặc `null`. Storefront xóa id đang nhớ khi đổi session, rồi tải giỏ của khách vừa đăng nhập. Tài khoản chưa có giỏ thì giỏ trống. Đăng nhập lại tài khoản cũ thì thấy món của tài khoản đó.

Tạo giỏ mới thì `transferCart` gắn `customer_id` ngay. Checkout vẫn gọi `transferCart`. Xóa cả giỏ xóa các dòng trên server trước khi quên id. Giỏ cũ chưa gắn `customer_id` không được gán cho người đăng nhập sau.
