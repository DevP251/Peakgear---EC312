# Smart Gear-Finder v2 — Data QA & Backend Sync Specification

> **Cập nhật:** 2026-12-01 · **Phạm vi:** `docs/gear-finder/` & `apps/storefront/`  
> **Đối tượng:** Data Team · Backend / Supabase Team · Frontend QA

---

## 1. Báo cáo Làm sạch Dữ liệu (`decathlon_leo_nui_specs_chuan_hoa.json`)

Toàn bộ **200 mã sản phẩm cha Decathlon** (`2.730` dòng `specs` chuẩn hóa) đã được kiểm toán, làm sạch các lỗi định dạng và đồng bộ sang `apps/storefront/src/mocks/catalog.json` mà **không làm thay đổi bất kỳ giá trị nào trong `spec_filters` hay 4 Golden Test Cases**.

| Hạng mục kiểm toán | Số lượng phát hiện | Hành động xử lý | Kết quả sau xử lý |
|---|---:|---|---|
| URL ảnh lỗi chứa `"NO_URL"` trong `images[]` | **138** | Loại bỏ toàn bộ chuỗi `"NO_URL/400x400?format=auto&f=800x800"`; giữ các ảnh `contents.mediadecathlon.com` hợp lệ (`f=800x800`) | **0** ảnh lỗi |
| Ký tự `\u00a0` đầu chuỗi trong `sizes[]` | **60** | Chuẩn hóa `"\u00a0Một cỡ duy nhất"` → `"Một cỡ duy nhất"` | **0** ký tự thừa |
| Nhãn size lỗi `"......"` (`8384991`) | **1** (trên JSON gốc) | Chuẩn hóa thành `"Một cỡ duy nhất"` (đồng bộ cả 2 biến thể tương ứng trong `catalog.json`) | **0** nhãn rác |
| Dấu chấm dư cuối size (`"S."`, `"M."`, `"L."`, `"XL."`, `"2XL."`, `"3XL."`, `"M/L / W33 L31."`, `"M/L / W33 L33."`) | **74** (trên JSON gốc) | Cắt bỏ dấu `.` dư cuối chuỗi và khử trùng lặp theo thứ tự | **0** dấu chấm dư |
| Ảnh cục bộ trong `public/images/products/` | **399** file (`200` Decathlon + `199` FanFan) | Đối chiếu 100% ảnh đại diện của **400** sản phẩm trong `catalog.json` (199 file FanFan do 2 mã dùng chung `placeholder.jpg`) | **0** file thiếu |

### Phạm vi Catalog trong Gear-Finder (`mock-adapter.ts`)
- `apps/storefront/src/mocks/catalog.json` chứa **400 sản phẩm**. Cả 200 mã Decathlon và 200 mã FanFan đều có `hasSpecFilters: true` cùng `spec_filters`, và đi qua cùng một hàm lọc.
- FanFan chỉ ghi thuộc tính đọc được từ tên hoặc thông số sẵn có: `group`, `activity_tags` (`hiking`, `trekking`, `camping`, thêm `snow_hiking` khi tên ghi tuyết), `weight_max_g`, và chống nước, dung tích, số người của lều hoặc IP khi nguồn ghi rõ. Câu quiz nào cần thuộc tính mà sản phẩm không có thì sản phẩm đó rời danh sách. Không bịa nhiệt độ comfort hay nhãn đối tượng.
- Số mã trong PDF là mốc của riêng 200 mã Decathlon. Sau khi cộng FanFan, đếm theo nhóm là clothing 78, footwear 52, wearable_accessory 55, backpack 37, lighting 25, accessory 126, tent 8, hydration 8, pole 7, sleeping_bag 4.

---

## 2. Hợp đồng API — đã thay

`POST /store/gear-finder/preview` và `POST /store/gear-finder/recommendations` **không còn là hợp đồng backend**. Không triển khai hai endpoint này, không lưu quiz, và không có `GET /store/bundles`.

Hợp đồng hiện tại nằm ở [`docs/PROJECT_SPEC.md`](../PROJECT_SPEC.md):

- Server Next tải catalog một lần bằng `GET /store/products`, rồi trình duyệt lọc. Đổi câu trả lời không gọi lại Medusa.
- Sản phẩm lẻ thêm bằng `POST /store/carts/:id/line-items`.
- Bundle từ kết quả lọc gồm mọi nhóm còn sản phẩm và chỉ tạo khi có từ 3 nhóm trở lên. Thêm bằng `POST /store/carts/:id/bundles`. Server giảm 10% không công khai trên các dòng của bộ đó.
- Combo cố định là một sản phẩm giá cố định, tách khỏi bundle này. Mã giảm công khai áp lên combo như sản phẩm thường.

Phần dưới đây giữ lại payload cũ để đối chiếu bộ lọc và các golden test ở mục 3. Đó là hành vi lọc trên client, không phải response của một route Medusa.

### 2.1. Payload lọc cũ (không phải route backend)

Endpoint nhẹ phục vụ cột **Live Advisor Sidebar** ở `/gear-finder`, trả về số lượng sản phẩm khớp theo thời gian thực khi người dùng đang chọn từng câu hỏi, đồng thời tự động tính **điều kiện gây thắt cổ chai** và **đề xuất nới lỏng 1 chạm** khi số lượng khớp = `0`.

**Payload lọc trên client** (các trường chưa chọn mặc định `'any'` / `'b_any'` / `'h_any'`). Không gửi payload này lên một route Gear-Finder.

```json
{
  "gear_groups": ["tent"],
  "activity": "any",
  "weather": "any",
  "water_need": "any",
  "max_item_weight": "any",
  "tent_occupancy": "people_4",
  "max_item_price": "any"
}
```

**Response (`200 OK`):**
```json
{
  "matchedCount": 0,
  "totalSpecCatalogCount": 200,
  "groupCounts": {},
  "activeBranches": {
    "capacity_backpack": false,
    "capacity_hydration": false,
    "tent_occupancy": true,
    "night_temperature": false,
    "audience": false
  },
  "narrowingCondition": {
    "questionId": "tent_occupancy",
    "label": "Q07 Sức chứa lều"
  },
  "relaxationSuggestions": [
    {
      "id": "relax_tent_3p",
      "label": "Chuyển sang Lều từ 3 người",
      "description": "Danh mục hiện có lều tối đa 3 chỗ — phù hợp chia nhóm hoặc ngủ 3 người.",
      "patch": { "tent_occupancy": "people_3" },
      "estimatedCount": 2
    },
    {
      "id": "relax_tent_2p",
      "label": "Chuyển sang Lều từ 2 người",
      "description": "Xem toàn bộ lều 2–3 người hiện có trong kho.",
      "patch": { "tent_occupancy": "people_2" },
      "estimatedCount": 3
    }
  ]
}
```

**Ràng buộc của bộ lọc trên client:**
1. Cùng một hàm lọc cho số lượng khớp tức thời và danh sách kết quả.
2. Gợi ý nới lỏng chỉ hiện khi còn sản phẩm sau khi nới. Không bịa `% match score`.

### 2.2. Hình dạng kết quả lọc trên client (không phải response backend)

Storefront tự tính các trường dưới đây để render thanh gỡ điều kiện và đề xuất nới lỏng khi không còn sản phẩm:

```json
{
  "id": "REC-ABC123",
  "appliedAnswers": {
    "gear_groups": ["backpack", "tent"],
    "capacity_backpack": "b_exact_20",
    "tent_occupancy": "people_2",
    "max_item_price": "any"
  },
  "groupCounts": {
    "backpack": 8,
    "tent": 3
  },
  "relaxationSuggestions": [],
  "summary": {
    "matchedCount": 11,
    "userChoices": [
      {
        "label": "Nhóm",
        "valueText": "Balo và ba lô nhỏ",
        "questionId": "gear_groups",
        "removableKey": "gear_groups",
        "removeValue": "backpack"
      }
    ]
  }
}
```

---

## 3. Bộ 8 Kịch bản Kiểm thử QA Chuẩn (Baseline Verification)

| # | Kịch bản | Đầu vào chính | Kết quả bắt buộc |
|---:|---|---|---|
| 1 | Golden Test 1 | `Q01=["backpack"], Q06="b_exact_20", Q10="price_500000"` | Đúng **5 mã**: `8977165, 8529019, 8529024, 8955893, 8955894` |
| 2 | Golden Test 2 | `Q01=["footwear"], Q02="snow_hiking", Q04="waterproof", Q10="price_1500000"` | Đúng **9 mã**: `8800108, 8737444, 8861952, 8961115, 8994024, 8843693, 8738058, 8992520, 8738735` |
| 3 | Golden Test 3 | `Q01=["sleeping_bag"], Q08="comfort_5"` | Đúng **1 mã**: `8799899` |
| 4 | Golden Test 4 | `Q01=["tent"], Q07="people_4"` | Decathlon vẫn **0 mã**. FanFan khớp 2 lều có sức chứa ghi trên tên: Kota Cloud 6 người và lều trung tâm 16 người. |
| 5 | Cross-group AND | `Q01=["backpack", "tent"], Q06_backpack="b_exact_20", Q07="people_2"` | **8** balo đúng 20L + **8** lều từ 2 người (3 Decathlon và 5 FanFan có số người trên tên) |
| 6 | Rain & Water | `Q03="rain"`; `Q04="resistant_only"`; `Q04="not_waterproof"` | **9 / 30 / 75**. Mưa và không chống thấm giữ số PDF. Kháng nước thêm 1 mã FanFan ghi rõ kháng nước |
| 7 | Q09 Shared Group Immunity | `Q01=["footwear", "lighting"], Q09="female"` | Giày còn nhãn `female` (16 mã). Đèn không bị câu này lọc, nên giữ 4 đèn Decathlon và thêm 21 đèn FanFan |
| 8 | Live Preview Parity & Q01 Reset | So sánh `previewFinderMatch` với `submitFinderAnswers`; bỏ chọn nhóm ở `Q01` | `preview.matchedCount === recommendations.products.length`; dọn sạch câu rẽ nhánh ẩn |
