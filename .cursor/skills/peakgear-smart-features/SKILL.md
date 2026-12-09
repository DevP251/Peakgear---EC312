---
name: peakgear-smart-features
description: Logic nghiệp vụ cho Gear-Finder, bundle ghép từ kết quả lọc, và combo cố định của Peakgear. Kích hoạt khi code tính năng gợi ý, bundle hoặc combo.
---

# Gear-Finder, bundle lọc và combo cố định

Đọc `docs/PROJECT_SPEC.md` trước khi sửa. Không tạo module `gear-finder`. Không thêm `POST /store/gear-finder`.

Tiền tệ là `vnd`, số nguyên, không nhân 100.

## 1. Smart Gear-Finder

Server Next tải catalog một lần bằng `GET /store/products` (phân trang, các trang sau cùng lúc, mỗi đợt tối đa 4, kèm `metadata` và giá biến thể), rồi gửi mảng đó xuống quiz và trang kết quả. Trình duyệt lọc trên mảng này. Đổi câu trả lời hoặc bỏ tiêu chí không gọi lại Medusa. Không có API quiz và không có bảng lưu kết quả quiz.

Nhóm trang bị nằm ở `metadata.gear_group`:

`backpack`, `footwear`, `clothing`, `wearable_accessory`, `tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`.

Trang kết quả có 2 tab:

- **Sản phẩm lẻ:** danh sách sau khi lọc. Thêm từng món bằng `POST /store/carts/:id/line-items`. Không gắn mức giảm riêng của bundle.
- **Bundle:** một bộ cho mỗi lần quiz. Dưới 3 nhóm thì tab trống. Từ 3 nhóm trở lên, mỗi nhóm còn sản phẩm góp một món. Món mặc định là sản phẩm còn hàng, rồi tới giá `vnd` cao nhất. Khách đổi sang món khác cùng nhóm trong tập đã lọc. Món đang chọn hiện ảnh, tên nhóm, tên và giá. **Đổi món** mở danh sách nhỏ hơn, cũng có ảnh, tên và giá. Một nhóm mở tại một thời điểm. Bấm ra ngoài hoặc Escape thì đóng. Hết hàng vẫn hiện và không chọn được. Tab này không hiện combo cố định.

## 2. Bundle từ kết quả lọc

`POST /store/carts/:id/bundles` chỉ dùng cho bộ ghép từ quiz:

```json
{
  "source": "finder",
  "items": [
    { "variant_id": "variant_01", "quantity": 1 }
  ]
}
```

Route này:

1. Đọc `metadata.gear_group` của từng sản phẩm. Từ chối giảm giá nếu không đủ 3 nhóm khác nhau. Có thể nhiều hơn 3.
2. Thêm mỗi biến thể thành một line item, cùng một `metadata.bundle_id`, nguồn là bundle từ kết quả lọc.
3. Ghi adjustment 10% trên đơn giá của từng dòng thuộc khối đó. Không tạo mã để khách tự gõ. Không áp mức này cho sản phẩm lẻ hay combo cố định.
4. Trả về cart của Medusa. Khi giỏ tính lại, gắn lại adjustment `finder-bundle` cho các dòng còn `metadata.bundle_source = "finder"`. Mức giảm là 10% của `unit_price * quantity`, làm tròn số nguyên `vnd`.

Storefront gom các dòng cùng `bundle_id` thành một khối. UI không tự nhân 10%.

## 3. Combo cố định

Combo là một sản phẩm với giá bán cố định. Có trên trang chủ, trang sản phẩm liên quan và `/bundles/[handle]`. Không tùy chỉnh món, không giảm bậc theo số món.

Trong giỏ, combo là một dòng ở giá cố định. Mã giảm giá công khai áp lên dòng đó như sản phẩm thường, khi combo đủ điều kiện của mã, qua promotion của Medusa. Mức giảm 10% của bundle Gear-Finder không gắn vào dòng combo.
