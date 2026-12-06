# Đặc tả Dự án & Nghiệp vụ: Peakgear E-Commerce Ecosystem

## 1. Tổng quan dự án
- **Tên dự án:** Peakgear — Hệ thống thương mại điện tử chuyên dụng cho thiết bị trekking, leo núi và cắm trại.
- **Mục tiêu học thuật:**
  - **EC312 (Thiết kế hệ thống TMĐT):** Xây dựng nền tảng Headless E-Commerce hoàn chỉnh với Web Storefront và 2 tính năng mở rộng (Gear-Finder, Bundle).
  - **EC402 (Phát triển ứng dụng TMĐT di động):** Phát triển ứng dụng di động tích hợp sâu với lõi hệ thống, tối ưu trải nghiệm ngoại tuyến (Offline-first) và thông báo đẩy (Push Notifications).
- **Danh mục:** Thiết bị outdoor (balo, lều, giày trekking, trang phục, bếp và dụng cụ sinh tồn). Đặc tả không ràng buộc số lượng SKU.
- **Thị trường & Tiền tệ:** Việt Nam. Đơn vị tiền tệ `vnd`, số nguyên, không nhân 100.

---

## 2. Kiến trúc hệ thống (Headless Monorepo)
Hệ thống dùng chung một lõi Backend và Cơ sở dữ liệu duy nhất để đồng bộ tồn kho, đơn hàng và dữ liệu người dùng theo thời gian thực giữa Web và Mobile:

- **`apps/backend` (MedusaJS v2):** Quản lý danh mục sản phẩm, biến thể (Variants), giỏ hàng, thanh toán giả lập (`manual`), xử lý đơn hàng (Fulfillment) và cung cấp REST API chuẩn.
- **`Database` (Supabase - PostgreSQL):** Lưu trữ tập trung toàn bộ dữ liệu hệ thống và dữ liệu của các Custom Modules.
- **`Storage` (Cloudinary):** Lưu trữ hình ảnh sản phẩm trên đám mây, đồng bộ URL ảnh cho toàn bộ thành viên nhóm.
- **`apps/storefront` (Next.js App Router):** Giao diện mua sắm trên trình duyệt Web.
- **`apps/mobile` (React Native / Expo):** Ứng dụng di động chạy trên Android, tích hợp SQLite cục bộ và Expo Push Notifications.

---

## 3. Nghiệp vụ cốt lõi & 2 Module mở rộng

### A. Luồng mua sắm & Vận hành chuẩn (Core Flow)
1. Khách hàng duyệt danh mục hoặc tìm kiếm sản phẩm theo thuộc tính kỹ thuật (sức chứa lều, dung tích balo, chỉ số chống nước).
2. Thêm biến thể sản phẩm vào giỏ hàng (`Cart`) $\rightarrow$ Chọn hình thức giao hàng (`Giao tiêu chuẩn` hoặc `Giao hàng cồng kềnh` cho lều/gậy) $\rightarrow$ Đặt hàng (`Order`).
3. Admin xử lý đơn trên Medusa Admin Dashboard $\rightarrow$ Tạo vận đơn (`Fulfillment`) $\rightarrow$ Hệ thống tự động cập nhật trạng thái đơn hàng.

### B. Smart Gear-Finder (lọc trang bị trên client)
- **Bài toán:** Người mới đi trekking không biết cần mua gì. Quiz giúp thu hẹp danh sách sản phẩm theo thông số họ vừa chọn.
- **Không có API riêng và không có bảng lưu quiz.** Storefront gọi `GET /store/products` (phân trang, gộp các trang), rồi lọc trên client theo câu trả lời. Thuộc tính lọc nằm trong `metadata` của sản phẩm. Nhóm trang bị (`metadata.gear_group`) dùng các giá trị: `backpack`, `footwear`, `clothing`, `wearable_accessory`, `tent`, `sleeping_bag`, `pole`, `lighting`, `hydration`, `accessory`.
- **Trang kết quả có 2 tab:**
  1. **Sản phẩm lẻ:** toàn bộ sản phẩm còn lại sau khi lọc. Thêm từng món bằng `POST /store/carts/:id/line-items`. Không giảm giá riêng.
  2. **Bundle:** một bộ cho mỗi lần quiz, tách khỏi combo cố định. Dưới 3 nhóm thì tab trống. Từ 3 nhóm trở lên, bộ gồm món đã chọn của mọi nhóm còn sản phẩm. Mỗi nhóm mặc định lấy sản phẩm còn hàng, rồi giá `vnd` cao nhất. Khách đổi được sang sản phẩm khác cùng nhóm trong tập đã lọc.

### C. Bundle từ kết quả lọc
- **Bài toán:** Ghép một bộ từ danh sách vừa lọc và giảm 10% chỉ trên bộ đó.
- Không có module `gear-finder`. Không có `POST /store/gear-finder`. Mức giảm này không phải mã khách gõ được, và không áp cho sản phẩm lẻ hay combo cố định.
- **Thêm bộ vào giỏ** gọi `POST /store/carts/:id/bundles`:
  1. Server kiểm tra các biến thể thuộc ít nhất 3 nhóm `gear_group` khác nhau. Có thể nhiều hơn 3. Không đủ thì từ chối giảm giá.
  2. Mỗi biến thể là một line item riêng, cùng `metadata.bundle_id`, đánh dấu nguồn là bundle từ kết quả lọc.
  3. Server ghi adjustment 10% trên đơn giá của từng dòng thuộc khối đó.
  4. Khi giỏ tính lại (địa chỉ, vận chuyển), adjustment được gắn lại cho các dòng còn `bundle_id` của bundle này.
- Storefront gom các dòng cùng `bundle_id` thành một khối. Admin, tồn kho và vận đơn vẫn thấy từng sản phẩm. Giá sau giảm lấy từ cart server trả về.

### D. Combo cố định
- **Bài toán:** Bán sẵn một số gói trang bị, bên cạnh bộ ghép từ Gear-Finder.
- Combo là **một sản phẩm** với **giá bán cố định**. Có trên trang chủ, trang sản phẩm liên quan và `/bundles/[handle]`. Khách không đổi thành phần gói và không có mức giảm bậc 10/15/20.
- Trong giỏ, combo là một dòng với giá cố định đó. Mã giảm giá công khai của cửa hàng áp lên dòng này như sản phẩm thường, khi combo đủ điều kiện của mã. Promotion của Medusa xử lý mã đó. Mức giảm riêng của bundle Gear-Finder không gắn vào combo.

---

## 4. Đặc thù nghiệp vụ trên Mobile App (EC402)
- **Local Database (`expo-sqlite`):**
  - Lưu cache danh mục sản phẩm xuống máy điện thoại ngay lần tải đầu tiên để giảm độ trễ mạng.
  - Lưu trữ ngoại tuyến (**Offline Gear Checklist**) từ kết quả của *Smart Gear-Finder*, giúp người dùng mở app kiểm tra đồ đạc ngay cả khi đang ở vùng núi không có sóng 4G/Wi-Fi.
- **Push Notifications (Thông báo đẩy tự động):**
  - Backend MedusaJS lắng nghe sự kiện đổi trạng thái đơn hàng (`order.placed`, `order.fulfillment_created`) và tự động bắn thông báo đẩy về điện thoại của khách hàng.