---
name: feature-planner
description: Lập kế hoạch kỹ thuật chi tiết trước khi code bất kỳ tính năng mới nào cho PeakGear (MedusaJS backend, Next.js storefront, React Native mobile app).
---

# Quy trình lập kế hoạch Feature (PeakGear)

Khi người dùng yêu cầu làm tính năng mới hoặc dùng từ khóa "lên plan", KHÔNG viết code implementation ngay. Hãy thực hiện theo đúng 4 bước sau:

1. **Khảo sát Codebase hiện tại**:
   - Đọc cấu trúc thư mục liên quan trong MedusaJS (`src/api`, `src/modules`, `src/workflows`), Next.js (`src/app`, `src/lib`) và Expo/React Native (nếu feature có trên mobile).
   - Kiểm tra schema dữ liệu hiện có (đặc biệt là cấu trúc `product.metadata` và Supabase tables).

2. **Định nghĩa Contract & Kiến trúc**:
   - **Data/Schema**: Các trường mới cần thêm vào `metadata` hoặc bảng DB.
   - **API Contract**: Liệt kê rõ Method, Endpoint, Request Body JSON và Response JSON mẫu. Bám route đang có, ví dụ `POST /store/carts/:id/bundles`. Không bịa `POST /store/gear-finder` hay `POST /store/gear-quiz`: quiz lọc trên client, không có API quiz.
   - **Business Logic**: Mô tả thuật toán, điều kiện lọc, hoặc luồng xử lý từng bước.

3. **Danh sách Edge Cases & Rủi ro**:
   - Liệt kê tối thiểu 3 trường hợp biên (ví dụ: không có sản phẩm nào khớp ngân sách, thiếu ảnh/metadata, sản phẩm hết hàng, hoặc user bỏ qua bước chọn).

4. **Chia nhỏ Task thực thi (Execution Checklist)**:
   - Chia thành các bước nhỏ độc lập theo thứ tự: `[Backend Data/Script] -> [Medusa API/Workflow] -> [Backend Test] -> [Frontend UI/State] -> [E2E/Integration Test]`.
   - Dừng lại và hỏi xác nhận của người dùng trước khi bắt đầu code Bước 1.