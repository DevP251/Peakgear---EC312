# Bug

Tiền vẫn là `vnd`, số nguyên.

## Chưa xử lý

Các phần đồng bộ đã triển khai. Các ca kiểm thử Mobile local đã hoàn tất, còn triển khai production theo kế hoạch ở [PLAN.md, mục 15](./PLAN.md#15-mobile--đồng-bộ-nhận-xét-trả-hàng-và-hoàn-tiền).

## Đã xử lý

Ghi ngày 22/12/2026.

- [x] App chuyển từ thanh toán giả lập sang SePay, đọc `payment_status`, bổ sung STK khi hủy/trả hàng
- [x] Web và Mobile hiện đúng badge trả hàng ngay cả khi fulfillment vẫn Delivered; xác định bằng lượng kho đã nhận trên từng dòng
- [x] Kho từ chối hàng trả: loại số lượng damaged khỏi số lượng nhận để tính tiền hoàn và chỉ ghi chờ hoàn tiền cho hàng đạt
- [x] Google Expo Go: mở callback bằng địa chỉ Metro có scheme exp thay vì scheme native; hỗ trợ quay lại app sau callback. Kiểm thử phiên Google thật và tải ảnh VietQR thật qua cấu hình Web thành công.

Ghi ngày 19/12/2026. Năm mục dưới đã xong. Phần mô tả là hành vi hiện tại, không phải việc còn phải sửa.

- [x] App: đơn COD không còn nút thanh toán
- [x] Web: đơn online chưa trả mở lại được QR
- [x] Hủy vận đơn giữ badge Chờ xác nhận
- [x] `returned` và `partially_returned` có badge riêng
- [x] Chi tiết đơn hiện mã vận đơn

Ghi ngày 10/12/2026.

- [x] Mobile: tìm kiếm chuyển sang tab Sản phẩm
- [x] Mobile Gear-Finder: trùng lựa chọn và React key khi bấm Đổi món

Ghi ngày 9/12/2026.

- [x] Giỏ đổi theo tài khoản

Ghi ngày 8/12/2026. Năm mục dưới đã xong. Phần mô tả là hành vi hiện tại, không phải việc còn phải sửa.

- [x] Bỏ tài khoản mẫu
- [x] Hệ thống chọn phương thức vận chuyển
- [x] Hủy đơn dùng popup của trang
- [x] Link thanh toán giả lập mở đúng cổng
- [x] Thêm vào giỏ bắt buộc đăng nhập

## App: đơn COD không còn nút thanh toán

Khách chọn COD rồi đặt hàng. Spec ghi COD không có QR, nhãn tiền là **Thanh toán khi nhận hàng**.

Tab Đơn hàng chỉ hiện nút **Thanh toán** khi `payment_method` là `bank_transfer`, `paymentState` là `unpaid`, và đơn chưa hủy. Đơn COD giữ nhãn **Thanh toán khi nhận hàng**. Màn chi tiết COD chỉ còn dòng thanh toán khi nhận hàng, không có mã QR.

Snapshot SQLite map lại `paymentState` từ `paymentMethod` khi đọc, không tin nhãn đã lưu nếu còn đọc được phương thức.

## Web: đơn online chưa trả mở lại được QR

Web tạo đơn trước bước QR. Đơn chuyển khoản chưa trả và còn hạn có nút **Thanh toán**; khi mở lại chi tiết, web gọi `GET /store/orders/:id/payment` lấy QR VietQR. Hạn thanh toán 10 phút, hết hạn thì hủy đơn. COD và đơn đã trả không mở QR. App đã chuyển sang SePay, cùng API thanh toán.

## Hủy vận đơn giữ badge Chờ xác nhận

Admin hủy fulfillment trên Medusa Admin thì `fulfillment_status` thành `canceled`. Đơn vẫn `pending` và admin tạo vận đơn mới được.

Mapper web và app chỉ coi đơn `canceled` / `cancelled` là **Đã hủy**. `fulfillment_status === "canceled"` khi đơn còn `pending` hiện **Chờ xác nhận**. Nút hủy của khách hiện lại. `POST /store/orders/:id/cancel` vẫn cho hủy vì `order.status` còn `pending` và không còn vận đơn mở.

## `returned` và `partially_returned` có badge riêng

Mapper badge ưu tiên hủy, đã trả hàng, trả một phần, đã yêu cầu trả hàng, hoàn tất, đang giao, đã xác nhận, rồi chờ xác nhận. `returned` hiện **Đã trả hàng**. `partially_returned` hiện **Trả một phần**. Khi khách đã gửi yêu cầu trả và kho chưa nhận, badge là **Đã yêu cầu trả hàng**. Nếu fulfillment vẫn Delivered sau khi kho nhận, badge dùng số lượng nhận trả để hiện Đã trả hàng hoặc Trả một phần. Tab lọc trên app giữ như cũ. Đơn trả hàng vẫn thấy ở **Tất cả**.

## Chi tiết đơn hiện mã vận đơn

Admin Mark as shipped nhập được tracking number. Web và app lấy fulfillment cùng `labels.tracking_number` và `labels.tracking_url`. Store API chỉ trả field nằm trong `allowed`, nên `/store/orders` và `/store/orders/:id` cho phép các field fulfillment và label đó.

Chi tiết đơn web và app hiện khối **Vận đơn** khi vận đơn chưa hủy, đã ship, và đã có mã hoặc link. Có `tracking_url` thì bấm mở được. Có `delivered_at` thì hiện ngày giao. Chưa ship thì không hiện khối này. App ghi các field đó vào snapshot đơn để đọc khi mất mạng.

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

Mục lịch sử ngày 8/12: link giả lập từng trỏ tới `http://localhost:3000/pay/mock`. Web và backend đã gỡ route giả lập khi chuyển sang SePay; app vẫn còn gọi luồng cũ. `STOREFRONT_URL` dùng cho link đặt lại mật khẩu và liên kết web.

## Thêm vào giỏ bắt buộc đăng nhập

Xem hàng và làm quiz không cần đăng nhập. Thêm món lẻ, combo và bộ Gear-Finder chỉ chạy khi đã có JWT khách. Chưa đăng nhập, nút thêm giỏ mở `/account/login` và quay lại trang đang xem. Giỏ không tăng.

`POST /store/carts`, `POST /store/carts/:id/line-items` và `POST /store/carts/:id/bundles` yêu cầu JWT khách. Đặt hàng vẫn bắt buộc đăng nhập. JWT cũ bị từ chối thì không xóa token để thử lại như khách vãng lai.

## Giỏ đổi theo tài khoản

Đăng nhập tài khoản nào thì hiện giỏ mở của tài khoản đó. `GET /store/customers/me/cart` trả `cart_id` của giỏ chưa hoàn tất mới nhất, hoặc `null`. Storefront xóa id đang nhớ khi đổi session, rồi tải giỏ của khách vừa đăng nhập. Tài khoản chưa có giỏ thì giỏ trống. Đăng nhập lại tài khoản cũ thì thấy món của tài khoản đó.

Tạo giỏ mới thì `transferCart` gắn `customer_id` ngay. Checkout vẫn gọi `transferCart`. Xóa cả giỏ xóa các dòng trên server trước khi quên id. Giỏ cũ chưa gắn `customer_id` không được gán cho người đăng nhập sau.

## Mobile Gear-Finder: trùng lựa chọn và React key khi bấm Đổi món

Mobile dùng ID Medusa làm định danh sản phẩm, giữ `catalog_id` riêng. Catalog API loại bản ghi lặp cùng ID trước khi đưa vào state và ghi cache. Hai sản phẩm Medusa khác nhau có cùng `catalog_id` vẫn được phân biệt, nên không cùng bị đánh dấu đang chọn.

Cache cũ được chuẩn hóa khi đọc bằng tập variant ID vì snapshot cũ không lưu ID Medusa. Thành phần combo dùng ID Medusa. Key và trạng thái chọn trong Gear-Finder dùng định danh sản phẩm đã chuẩn hóa.

Kiểm thử hồi quy `node scripts/test-finder-identity.cjs` trong `apps/mobile` và TypeScript đã đạt. Lint không có lỗi, còn 19 cảnh báo ở code hiện có. Chưa kiểm chứng trực tiếp trên Android với catalog của phiên báo lỗi; chưa xác định nguồn dữ liệu trùng của phiên đó.

## Mobile: tìm kiếm chuyển sang tab Sản phẩm

Thanh tìm kiếm chung xử lý Enter/phím Search: bỏ khoảng trắng hai đầu từ khóa, đóng bàn phím và chuyển sang tab Sản phẩm. Nếu đang ở tab Sản phẩm thì cập nhật tại chỗ. Từ khóa dùng chung qua SearchContext; bộ lọc và cách sắp xếp hiện tại được giữ. Từ khóa rỗng hiển thị danh mục theo bộ lọc; không khớp thì hiện trạng thái không có kết quả.

Trang chủ giữ danh sách sản phẩm tiêu biểu và combo, không lọc các khối này theo từ khóa tìm kiếm.

Đã kiểm tra handler với router và bàn phím giả lập: giữ từ khóa, trim, điều hướng, từ khóa rỗng và không điều hướng lại trên tab Sản phẩm. TypeScript đạt; lint có 0 lỗi và 19 cảnh báo hiện có. Chưa kiểm chứng thao tác trực tiếp trên Android.
