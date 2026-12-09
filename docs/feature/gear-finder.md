# Gear-Finder và bộ giảm 10%

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Không có bảng quiz: câu trả lời chỉ sống trên trình duyệt, bộ trong giỏ nằm ở metadata của từng dòng.

Gear-Finder giúp người mới chọn trang bị. Không có API quiz, không có `POST /store/gear-finder` và không lưu câu trả lời. Server Next tải sản phẩm một lần bằng `GET /store/products`, gộp các trang, rồi gửi mảng đó xuống quiz. Quiz lọc trên trình duyệt theo `metadata` và câu trả lời, không gọi lại Medusa.

Trang kết quả có hai tab:

1. **Sản phẩm lẻ:** mọi món còn lại sau khi lọc. Thêm từng món bằng line item thường, không giảm riêng.
2. **Bộ trang bị:** chỉ hiện khi kết quả còn ít nhất ba nhóm `gear_group` khác nhau. Mỗi nhóm mặc định món còn hàng, rồi giá `vnd` cao nhất. Dưới ba nhóm thì tab bộ để trống.

Khách đổi món trong cùng nhóm, chỉ trong tập đã lọc. Dòng đang chọn hiện ảnh, tên nhóm, tên và giá. Bấm **Đổi món** thì mở danh sách các món cùng nhóm, mỗi dòng nhỏ hơn và cũng có ảnh, tên, giá. Chỉ một nhóm mở tại một thời điểm. Bấm ra ngoài hoặc bấm Escape thì đóng. Sản phẩm hết hàng vẫn nằm trong danh sách, có nhãn Hết hàng, và không bấm chọn được. Nhóm chỉ còn một món thì nút Đổi món tắt.

Thêm cả bộ gọi `POST /store/carts/:id/bundles`. Server từ chối nếu dưới ba món, biến thể lặp, biến thể đã có trong giỏ, sản phẩm không có `gear_group`, hoặc chưa đủ ba nhóm khác nhau. Mỗi món thành một dòng, cùng `metadata.bundle_id` và `metadata.bundle_source = "finder"`. Adjustment `finder-bundle` bằng 10% trên `unit_price * quantity` của từng dòng đó, làm tròn số nguyên. Khi giỏ tính lại vì địa chỉ hoặc vận chuyển, adjustment được gắn lại cho các dòng còn `bundle_source = "finder"`. Xóa cả bộ bằng cách xóa lần lượt từng dòng. Admin, tồn kho và vận đơn vẫn thấy từng sản phẩm.

```mermaid
sequenceDiagram
  participant Khách
  participant Web
  participant API as Store API
  Khách->>Web: Mở quiz
  Web->>API: GET /store/products (một lần trên server Next)
  API-->>Web: Sản phẩm và metadata
  Web->>Web: Gửi catalog xuống quiz, lọc trên trình duyệt
  Khách->>Web: Thêm bộ
  Web->>Web: Thiếu JWT thì mở trang đăng nhập
  Web->>API: POST /store/carts/:id/bundles
  API->>API: Kiểm tra ít nhất 3 nhóm
  API-->>Web: Giỏ, mỗi món một dòng, adjustment finder-bundle
```

## `POST /store/carts/:id/bundles`

Header: `x-publishable-api-key` và JWT khách (`session` hoặc `bearer`). Storefront không gọi route này khi chưa đăng nhập.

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
