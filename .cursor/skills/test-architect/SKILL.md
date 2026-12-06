---
name: test-architect
description: Thiết kế và viết Unit Test, Integration Test cho logic nghiệp vụ, API MedusaJS và UI components của PeakGear.
---

# Tiêu chuẩn viết Test (PeakGear)

Khi được yêu cầu viết test hoặc sau khi hoàn thành một module/API mới, hãy thực hiện:

1. **Xác định phạm vi test**:
   - **Unit Test (Jest / Vitest)**: Cho các hàm thuần túy (pure functions) như chuẩn hóa dữ liệu, tính điểm xếp hạng sản phẩm (scoring), lọc ngân sách, tính tổng tiền combo.
   - **API Integration Test**: Test các endpoint `/store/*` của MedusaJS với mock request/response.

2. **Bộ test case bắt buộc phải có**:
   - **Happy Path**: Đầu vào hợp lệ chuẩn, trả về đúng cấu trúc dữ liệu và thứ tự xếp hạng mong đợi.
   - **Boundary Cases**: Giá trị nằm ngay ranh giới (ví dụ: tổng giá combo đúng bằng ngân sách tối đa, nhiệt độ đúng bằng `min_temp`).
   - **Empty / Fallback Cases**: Không có sản phẩm nào thỏa mãn điều kiện lọc -> API phải trả về mảng rỗng hoặc gợi ý thay thế an toàn thay vì lỗi `undefined`/`null`.
   - **Invalid Input**: Thiếu trường bắt buộc hoặc sai kiểu dữ liệu -> Trả về HTTP 400 kèm thông báo lỗi rõ ràng.

3. **Quy tắc viết code test**:
   - Đặt tên test theo chuẩn: `should [kết quả mong đợi] when [điều kiện đầu vào]`.
   - Mock dữ liệu sản phẩm bám sát cấu trúc thực tế của Decathlon (`metadata.weather`, `metadata.waterproof`, `metadata.capacity_liters`, `rating`, `review_count`).
   - Sau khi tạo file test, chạy lệnh test bằng terminal tool của Cursor và tự động sửa lỗi nếu có case nào fail.