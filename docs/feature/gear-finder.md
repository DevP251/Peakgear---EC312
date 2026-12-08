# Gear-Finder và bộ giảm 10%

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Không có bảng quiz: câu trả lời chỉ sống trên trình duyệt, bộ trong giỏ nằm ở metadata của từng dòng.

Gear-Finder giúp người mới chọn trang bị. Không có API quiz, không có `POST /store/gear-finder` và không lưu câu trả lời. Storefront tải sản phẩm bằng `GET /store/products`, gộp các trang, rồi lọc trên trình duyệt theo `metadata` và câu trả lời.

Trang kết quả có hai tab:

1. **Sản phẩm lẻ:** mọi món còn lại sau khi lọc. Thêm từng món bằng line item thường, không giảm riêng.
2. **Bộ trang bị:** chỉ hiện khi kết quả còn ít nhất ba nhóm `gear_group` khác nhau. Mỗi nhóm mặc định món còn hàng, rồi giá `vnd` cao nhất. Khách đổi sang món khác cùng nhóm trong tập đã lọc. Dưới ba nhóm thì tab bộ để trống.

Thêm cả bộ gọi `POST /store/carts/:id/bundles`. Server từ chối nếu dưới ba món, biến thể lặp, biến thể đã có trong giỏ, sản phẩm không có `gear_group`, hoặc chưa đủ ba nhóm khác nhau. Mỗi món thành một dòng, cùng `metadata.bundle_id` và `metadata.bundle_source = "finder"`. Adjustment `finder-bundle` bằng 10% trên `unit_price * quantity` của từng dòng đó, làm tròn số nguyên. Khi giỏ tính lại vì địa chỉ hoặc vận chuyển, adjustment được gắn lại cho các dòng còn `bundle_source = "finder"`. Xóa cả bộ bằng cách xóa lần lượt từng dòng. Admin, tồn kho và vận đơn vẫn thấy từng sản phẩm.

```mermaid
sequenceDiagram
  participant Khách
  participant Web
  participant API as Store API
  Khách->>Web: Trả lời quiz
  Web->>API: GET /store/products
  API-->>Web: Sản phẩm và metadata
  Web->>Web: Lọc trên client, chọn mặc định từng nhóm
  Khách->>Web: Thêm bộ
  Web->>API: POST /store/carts/:id/bundles
  API->>API: Kiểm tra ít nhất 3 nhóm
  API-->>Web: Giỏ, mỗi món một dòng, adjustment finder-bundle
```

## `POST /store/carts/:id/bundles`

Header: `x-publishable-api-key`. Không bắt đăng nhập.

Body:

```json
{
  "source": "finder",
  "items": [
    { "variant_id": "variant_xxx", "quantity": 1 },
    { "variant_id": "variant_yyy", "quantity": 1 },
    { "variant_id": "variant_zzz", "quantity": 1 }
  ]
}
```

`source` chỉ nhận `"finder"`. `items` có ít nhất ba phần tử, mỗi `variant_id` một lần, `quantity` là số nguyên dương.

Response `200`:

```json
{
  "cart": {}
}
```

`cart` là giỏ Medusa sau khi thêm dòng và gắn adjustment. Số tiền trong giỏ là số nguyên `vnd`.
