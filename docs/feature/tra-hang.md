# Trả hàng

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Route trả hàng của khách còn gửi JWT.

Khách gửi yêu cầu trên web hoặc trên app. Admin nhận hàng trên Medusa Admin. App gửi cùng `GET`/`POST /store/orders/:id/returns`, kèm JWT trong `expo-secure-store` và header `x-publishable-api-key`. Mất mạng thì app chỉ đọc snapshot đơn, không gọi điều kiện trả và không gửi yêu cầu.

Nhận hàng và hoàn tiền là hai bước. Form web bắt buộc ngân hàng, số tài khoản và tên chủ tài khoản. App chưa gửi STK; sau khi backend bắt buộc ba trường này, gửi trả từ app sẽ bị từ chối cho đến khi làm form app.

## Luật

- Chỉ đơn đã giao, trong 30 ngày từ `delivered_at`.
- Khách xác nhận hàng còn tem và chưa dùng. Kho vẫn kiểm thật.
- Combo trả cả dòng. Bộ Gear-Finder trả từng món.
- Chỉ hoàn tiền hàng. Không hoàn phí giao 35.000 đ / 55.000 đ. Không đổi size hoặc mẫu.
- Đơn `bank_transfer` chỉ trả được khi `payment_status` là `paid`. Đơn COD trả được sau khi giao.
- COD và chuyển khoản đã trả đều phải gửi STK lúc yêu cầu trả.
- Đơn `pending_refund` hoặc `refunded` không gửi thêm yêu cầu trả.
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

`eligible` là `false` khi đơn chưa giao, quá 30 ngày, online chưa trả, đang chờ hoàn tiền, đã hoàn tiền, hoặc đã hủy. `reason` là câu tiếng Việt để hiện trên web và app.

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

Thiếu ngân hàng, số tài khoản hoặc tên chủ tài khoản thì `400`. Server lưu ba trường này vào metadata đơn, chưa đổi `payment_status`. Server tự gắn shipping option trả hàng giá 0. Combo phải gửi đủ số lượng còn lại của dòng. Số lượng finder không vượt phần chưa trả.

Response `200`:

```json
{ "id": "return_xxx", "order_id": "order_xxx", "status": "requested" }
```

## Admin nhận hàng

Server gắn kho TP. Hồ Chí Minh khi tạo return, để kho nhận hàng được. Khách gửi yêu cầu trả thì backend gửi mail đã nhận yêu cầu trả. Admin nhận return trên Medusa Admin, dismiss món không đạt, rồi confirm. Confirm thì Medusa cộng tồn, gồm kit combo. Subscriber `order.return_received` ghi `payment_status = pending_refund` và `refund_amount` bằng tiền hàng của số lượng đã nhận khi có ít nhất một món được nhận, rồi gửi mail đã nhận hàng trả và đang chờ hoàn tiền. Không gọi refund payment của Medusa. Phí giao giữ nguyên. Nếu kho dismiss hết món thì không ghi chờ hoàn tiền và không gửi mail nhận hàng.

Admin xem STK và số tiền hoàn trên widget **Hoàn tiền** của đơn. Sau khi chuyển khoản tay, admin bấm **Đã hoàn tiền** để gọi `POST /admin/orders/:id/refund` và ghi `payment_status = refunded`, rồi gửi mail đã hoàn tiền.

Web hiện **Chờ hoàn tiền** rồi **Đã hoàn tiền**. Badge giao hàng vẫn theo `returned` / `partially_returned`. App chưa map `pending_refund`; nhãn **Đã hoàn tiền** trên app vẫn đọc `payment_status` hoặc `mock_payment_status` khi là `refunded`. App ghi badge và nhãn đó vào snapshot SQLite để đọc khi mất mạng.
