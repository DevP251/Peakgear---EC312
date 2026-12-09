# Xem hàng và combo cố định

Tiền là `vnd`, số nguyên, không nhân 100. Mọi request Store API gửi header `x-publishable-api-key`. Combo không có bảng riêng: nó là một sản phẩm Medusa, thành phần nằm trong metadata.

Khách xem danh mục, tìm sản phẩm và mở trang chi tiết mà không cần đăng nhập. Thêm sản phẩm hoặc combo vào giỏ thì phải đăng nhập. Danh mục lấy từ `GET /store/products`. Sản phẩm thường phải có `metadata.gear_group` thuộc một trong mười nhóm: `backpack`, `footwear`, `clothing`, `wearable_accessory`, `tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`. Sản phẩm không có nhóm hợp lệ không vào danh mục.

Combo không đi qua bộ ánh xạ danh mục đó. Combo là một sản phẩm Medusa có `metadata.kind = "combo"`, một giá `vnd` cố định và danh sách thành phần trong `metadata.components`. Mỗi thành phần gồm `product_id`, `variant_id` và `quantity`. Admin tạo hoặc sửa combo từ sản phẩm có sẵn. Tồn của combo là inventory kit: biến thể combo gắn các inventory item của thành phần với `required_quantity`, nên bán một combo trừ tồn từng món bên trong.

Bốn combo đã seed: Day-Hike, Trekking, Chinh Phục, Cắm Trại. Chúng hiện trên trang chủ và tại `/bundles/[handle]`. Khách không đổi thành phần. Combo không vào Gear-Finder và không nhận mức giảm 10% của bộ lọc. Trong giỏ, combo là một dòng; mã giảm công khai của Medusa vẫn áp được nếu combo đủ điều kiện của mã đó.

```mermaid
flowchart TD
  catalog["GET /store/products"] --> split{metadata.kind}
  split -->|combo| comboPage["Trang combo và trang chủ"]
  split -->|sản phẩm thường có gear_group| listing["Danh mục, tìm kiếm, chi tiết"]
  comboPage --> cartLine["Một dòng giỏ, giá cố định"]
  listing --> single["Thêm từng biến thể"]
  listing --> finder["Gear-Finder lọc trên client"]
```
