# Trả hàng

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Route trả hàng của khách còn gửi JWT.

Web và app gửi yêu cầu trả hàng trực tiếp từ chi tiết đơn. Admin nhận hàng trên Medusa Admin. App gửi cùng `GET`/`POST /store/orders/:id/returns`, kèm JWT trong `expo-secure-store` và header `x-publishable-api-key`. Mất mạng thì app chỉ đọc snapshot đơn, không gọi điều kiện trả và không gửi yêu cầu.

Nhận hàng và hoàn tiền là hai bước. Form web bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản. App cũng bắt buộc ba trường STK và gửi cùng API.

## Luật

- Chỉ đơn đã giao, trong 30 ngày từ `delivered_at`.
- Khách xác nhận hàng còn tem và chưa dùng. Kho vẫn kiểm thật.
- Combo trả cả dòng. Bộ Gear-Finder trả từng món.
- Chỉ hoàn tiền hàng. Không hoàn phí giao 35.000 đ / 55.000 đ. Không đổi size hoặc mẫu.
- Đơn `bank_transfer` chỉ trả được khi `payment_status` là `paid`. Đơn COD trả được sau khi giao.
- COD và chuyển khoản đã trả đều phải gửi STK lúc yêu cầu trả.
- Đơn `pending_refund` hoặc `refunded` không gửi thêm yêu cầu trả. Backend cũng chặn khi có dòng với `return_requested_quantity > return_received_quantity + return_dismissed_quantity`.
- Admin không tạo vận đơn cho đơn online chưa `paid`.
- Dùng return của Medusa. Không có bảng riêng.

Cửa hàng cần shipping option **Trả hàng**, giá 0, `is_return = true`. Chạy `npx medusa exec ./src/scripts/configure-peakgear-store.ts` nếu option này chưa có.

`POST /store/returns` của Medusa bị khóa. Khách dùng route Peakgear.

## `GET /store/orders/:id/returns`

Header: `x-publishable-api-key` và JWT của đúng khách sở hữu đơn.

Response `200`:

```json
{
  "order_id": "order_xxx",
  "eligible": true,
  "reason": null,
  "delivered_at": "2026-12-01T00:00:00.000Z",
  "items": [
    { "id": "orli_xxx", "remaining_quantity": 1, "combo": false }
  ]
}
```

`eligible` là `false` khi đơn chưa giao, quá 30 ngày, online chưa trả, đang chờ hoàn tiền, đã hoàn tiền, đã hủy, hoặc đã có yêu cầu trả đang chờ kho nhận. `reason` là câu tiếng Việt để hiện trên web và app. Khi khách vừa gửi trả và kho chưa nhận, web và app hiện badge **Đã yêu cầu trả hàng** và không hiện lại form.

## `POST /store/orders/:id/returns`

Header: `x-publishable-api-key` và JWT của đúng khách sở hữu đơn.

Body:

```json
{
  "items": [{ "id": "orli_xxx", "quantity": 1 }],
  "unused_with_tags": true,
  "note": "optional",
  "refund_bank_name": "MSB",
  "refund_account_number": "0123456789",
  "refund_account_name": "NGUYEN VAN A"
}
```

Thiếu ngân hàng, số tài khoản hoặc tên chủ tài khoản thì `400`. Ba trường theo thứ tự dài tối đa 80, 40 và 80 ký tự. `note` tối đa 500 ký tự. Server lưu ba trường này vào metadata đơn, chưa đổi `payment_status`. Server tự gắn shipping option trả hàng giá 0. Combo phải gửi đủ số lượng còn lại của dòng. Số lượng finder không vượt phần chưa trả.

Response `200`:

```json
{ "id": "return_xxx", "order_id": "order_xxx", "status": "requested" }
```

## Admin nhận hàng

Server gắn kho TP. Hồ Chí Minh khi tạo return, để kho nhận hàng được. Khách gửi yêu cầu trả thì backend gửi mail đã nhận yêu cầu trả. Admin nhận return trên Medusa Admin, dismiss món không đạt, rồi confirm. Confirm thì Medusa cộng tồn, gồm kit combo. Subscriber `order.return_received` ghi `payment_status = pending_refund` và `refund_amount` bằng tiền hàng của số lượng đã nhận khi có ít nhất một món được nhận, rồi gửi mail đã nhận hàng trả và đang chờ hoàn tiền. Không gọi refund payment của Medusa. Phí giao giữ nguyên. Medusa cộng lượng dismiss vào `return.items.received_quantity`; workflow trừ `damaged_quantity` để chỉ hoàn tiền món đạt. Nếu kho dismiss hết món thì không ghi chờ hoàn tiền và không gửi mail nhận hàng.

Admin xem STK và số tiền hoàn trên widget **Hoàn tiền** của đơn. Sau khi chuyển khoản tay, admin bấm **Đã hoàn tiền** để gọi `POST /admin/orders/:id/refund` và ghi `payment_status = refunded`, rồi gửi mail đã hoàn tiền.

## `GET /admin/peakgear/returns`

Admin đã đăng nhập. Query `queue` nhận `action`, `receive`, `refund`, `received`, `refunded` hoặc `all`. Mặc định `action` gồm đơn cần nhận hàng và đơn chờ hoàn tiền. Query `order_id` trả mọi dòng và bộ đếm của đúng đơn đó, bỏ qua bộ lọc queue. Endpoint hiện đọc tối đa 1.000 return và 1.000 đơn mỗi lần.

Response `200` (ví dụ rút gọn mảng kết quả):

```json
{
  "counts": {
    "action": 2,
    "receive": 1,
    "refund": 1,
    "received": 0,
    "refunded": 2,
    "all": 4
  },
  "returns": [
    {
      "id": "return_xxx",
      "return_id": "return_xxx",
      "order_id": "order_xxx",
      "display_id": "26",
      "customer": "Phước Đặng",
      "created_at": "2026-12-22T00:00:00.000Z",
      "return_status": "requested",
      "payment_status": "paid",
      "queue": "receive",
      "action_label": "Cần nhận hàng",
      "refund_amount": 0,
      "item_quantity": 1
    }
  ]
}
```

Danh sách Orders của Medusa vẫn ghi Fulfillment **Delivered** sau khi giao, kể cả khi đã có yêu cầu trả. Admin lọc đơn trả ở trang **Trả hàng** (`/app/returns`, nested dưới Orders). Widget **Trả hàng cần xử lý** nằm trên danh sách Orders. Chi tiết đơn có widget **Trả hàng**. Dashboard dẫn từ **Yêu cầu trả**, **Chờ hoàn tiền**, **Đã hoàn** sang đúng bộ lọc. Đơn hủy chuyển khoản đã trả cũng vào hàng chờ hoàn tiền.

Chi tiết đơn trên web có nút **Trả hàng** ở cuối. Bấm nút mới mở form. Đơn chờ xác nhận, đã xác nhận hoặc đang giao thì ẩn nút. Hết hạn, đã gửi yêu cầu hoặc không còn dòng đủ điều kiện thì nút bị vô hiệu hóa. Sau gửi thành công, form đóng và web tải lại danh sách đơn ở chế độ không hiện loading toàn danh sách. Web hiện **Chờ hoàn tiền** rồi **Đã hoàn tiền**. Khi kho chưa nhận, badge web và app là **Đã yêu cầu trả hàng**. Sau khi kho nhận, badge theo `returned` / `partially_returned` hoặc lượng nhận trả từ từng dòng khi fulfillment vẫn Delivered. App cũng có nút mở form và khóa nút sau khi gửi, đọc `payment_status` để hiện Chờ hoàn tiền/Đã hoàn tiền, giữ hỗ trợ cờ mock cho đơn cũ. App ghi badge và nhãn vào snapshot SQLite.
