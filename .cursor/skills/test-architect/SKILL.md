---
name: test-architect
description: Thiết kế và viết Unit Test, Integration Test cho logic nghiệp vụ, API MedusaJS và UI components của PeakGear.
---

# Tiêu chuẩn viết Test (PeakGear)

Khi được yêu cầu viết test hoặc sau khi hoàn thành một module/API mới, hãy thực hiện:

1. **Xác định phạm vi test**:
   - **Unit Test (Jest)**: Cho các hàm thuần túy đang có, như lọc `spec_filters`, chọn món mặc định của bộ (còn hàng rồi giá cao nhất), `finderDiscountAmount`, và phí giao trong `calculateCartTotals`. Không có hàm chấm điểm hay xếp hạng sao.
   - **API Integration Test**: Test các endpoint `/store/*` của MedusaJS với mock request/response.

2. **Bộ test case bắt buộc phải có**:
   - **Happy Path**: Đầu vào hợp lệ chuẩn, trả về đúng cấu trúc dữ liệu và thứ tự xếp hạng mong đợi.
   - **Boundary Cases**: Giá trị nằm ngay ranh giới (ví dụ: `item_total` đúng 500.000 đ thì giao tiêu chuẩn là 0, dưới mốc thì 35.000 đ, giao cồng kềnh vẫn 55.000 đ, bộ đúng 3 nhóm thì được giảm).
   - **Empty / Fallback Cases**: Không có sản phẩm nào thỏa mãn điều kiện lọc -> API phải trả về mảng rỗng hoặc gợi ý thay thế an toàn thay vì lỗi `undefined`/`null`.
   - **Invalid Input**: Thiếu trường bắt buộc hoặc sai kiểu dữ liệu -> Trả về HTTP 400 kèm thông báo lỗi rõ ràng.

3. **Quy tắc viết code test**:
   - Đặt tên test theo chuẩn: `should [kết quả mong đợi] when [điều kiện đầu vào]`.
   - Mock dữ liệu sản phẩm bám `metadata.gear_group`, `metadata.spec_filters` và `metadata.kind`. Không bịa `rating`, `review_count`, `metadata.weather` hay `metadata.capacity_liters` ở tầng metadata gốc.
   - Sau khi tạo file test, chạy lệnh test bằng terminal tool của Cursor và tự động sửa lỗi nếu có case nào fail.