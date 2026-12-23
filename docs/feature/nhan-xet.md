# Nhận xét

Tiền không liên quan. Mọi request Store API gửi header `x-publishable-api-key`. Viết nhận xét và đọc quyền viết còn gửi JWT khách.

Nhận xét nằm ở module `productReview`, bảng `product_review`. Không dùng `rating` / `reviewCount` giả trong `catalog.json`. Combo được nhận xét trên mã sản phẩm combo, tách với nhận xét từng món bên trong.

## Luật

- Chỉ viết sau khi khách có đơn không hủy, vận đơn đã giao, và dòng hàng chứa đúng `product_id`.
- Mỗi khách một nhận xét cho một sản phẩm.
- Sao từ 1 đến 5. Nội dung không bắt buộc, tối đa 1000 ký tự.
- Nhận xét hiện ngay, không chờ duyệt.
- Khách chưa đăng nhập vẫn đọc được danh sách và điểm trung bình.
- Trang chi tiết sản phẩm và combo trên web chỉ hiện điểm trung bình và hai nhận xét đầu. **Xem thêm** hiện toàn bộ nhận xét đã tải, **Thu gọn nhận xét** trở về hai nhận xét đầu. Form viết trên web nằm trên chi tiết đơn đã giao, mỗi dòng đủ điều kiện có nút **Nhận xét** bên phải giá; bao gồm món lẻ, combo và từng món trong bộ Gear-Finder. Đã nhận xét thì hiện badge **Đã nhận xét**, không gửi lại cho cùng sản phẩm.
- App cũng hiện hai nhận xét đầu với Xem thêm/Thu gọn trên sản phẩm/combo và form viết từng dòng trên chi tiết đơn đã giao. Sau gửi, app cập nhật badge, danh sách nhận xét đã cache và điểm catalog. App mất mạng chỉ đọc bản SQLite đã tải. Gửi nhận xét cần server.

## `GET /store/reviews/summaries`

Header: `x-publishable-api-key`.

Response `200`:

```json
{
  "summaries": [
    { "product_id": "prod_xxx", "average": 4.5, "count": 2 }
  ]
}
```

`average` làm tròn một chữ số thập phân. Sản phẩm chưa có nhận xét không có trong mảng. Storefront và app gắn điểm này sau khi tải catalog, để sort **Được đánh giá cao** dùng điểm thật.

## `GET /store/products/:id/reviews`

Header: `x-publishable-api-key`. `:id` là mã sản phẩm Medusa.

Response `200`:

```json
{
  "product_id": "prod_xxx",
  "average": 4.5,
  "count": 2,
  "reviews": [
    {
      "id": "prev_xxx",
      "product_id": "prod_xxx",
      "customer_name": "Nguyễn Văn A",
      "rating": 5,
      "content": "Balo ôm lưng, đi cả ngày không mỏi.",
      "created_at": "2026-12-19T00:00:00.000Z"
    }
  ]
}
```

## `GET /store/products/:id/reviews/me`

Header: `x-publishable-api-key` và JWT khách.

Response `200`:

```json
{
  "product_id": "prod_xxx",
  "can_review": true,
  "already_reviewed": false,
  "reason": null
}
```

`can_review` là `false` khi chưa giao hàng hoặc đã nhận xét. `already_reviewed` cho web biết khi nào hiện badge Đã nhận xét. `reason` là câu tiếng Việt cho client.

## `POST /store/products/:id/reviews`

Header: `x-publishable-api-key` và JWT khách.

Body:

```json
{
  "rating": 5,
  "content": "Balo ôm lưng, đi cả ngày không mỏi."
}
```

`content` có thể bỏ. Thành công trả về nhận xét vừa tạo. Trùng khách và sản phẩm, chưa giao, hoặc sai số sao thì bị từ chối.
