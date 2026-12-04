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
- `apps/storefront/src/mocks/catalog.json` chứa **400 sản phẩm** (`200` Decathlon gắn `hasSpecFilters: true` + `spec_filters`, và `200` FanFan gắn `hasSpecFilters: false`).
- Động cơ lọc Gear-Finder (`previewFinderMatch` & `submitFinderAnswers`) **chỉ xét tập `hasSpecFilters === true` (200 mã chuẩn hóa)** theo đúng đặc tả trong `PeakGear_Quiz_Loc_Theo_Thuoc_Tinh.pdf`. Các mã FanFan vẫn phục vụ bình thường ở Catalog PLP, PDP, Search Overlay, Cart và Smart Bundles.

---

## 2. Hợp đồng API Mới cho Backend & Supabase

### 2.1. `POST /store/gear-finder/preview` (Live Match Telemetry)

Endpoint nhẹ phục vụ cột **Live Advisor Sidebar** ở `/gear-finder`, trả về số lượng sản phẩm khớp theo thời gian thực khi người dùng đang chọn từng câu hỏi, đồng thời tự động tính **điều kiện gây thắt cổ chai** và **đề xuất nới lỏng 1 chạm** khi số lượng khớp = `0`.

**Request Body:** Giống hoàn toàn `POST /store/gear-finder/recommendations` (chấp nhận cả payload chưa hoàn tất, các trường chưa gửi mặc định `'any'` / `'b_any'` / `'h_any'`).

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

**Ràng buộc bắt buộc cho Backend:**
1. **Preview Parity:** Bộ điều kiện lọc ở `/preview` và `/recommendations` phải dùng chung một SQL/filter builder để `preview.matchedCount === recommendations.products.length` trong 100% trường hợp.
2. **Verified `estimatedCount`:** Mọi phần tử trong `relaxationSuggestions` chỉ được trả về khi `estimatedCount > 0` (tính bằng truy vấn `COUNT(*)` thật trên tập đang lọc sau khi áp `patch`). Không bao giờ trả gợi ý ảo hoặc `% match score`.

### 2.2. Mở rộng Response của `POST /store/gear-finder/recommendations` (Zero Dead-End Recovery & Filter Chips)

Ngoài `id`, `summary`, `products`, `bundles`, Backend bổ sung các trường sau để FE render thanh gỡ nhanh điều kiện (`×`), bộ lọc phụ theo nhóm, và đề xuất nới lỏng khi 0 kết quả:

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
| 4 | Golden Test 4 | `Q01=["tent"], Q07="people_4"` | **0 mã** + có ít nhất 1 `relaxationSuggestion` (`tent_occupancy: people_3` -> `2` mã) |
| 5 | Cross-group AND | `Q01=["backpack", "tent"], Q06_backpack="b_exact_20", Q07="people_2"` | Giữ cả **8** balo 20L + **3** lều >= 2 người (**11 mã**) |
| 6 | Rain & Water | `Q03="rain"` (9 mã); `Q04="resistant_only"` (29 mã, loại `waterproof`); `Q04="not_waterproof"` (75 mã, loại `waterproof`) | Khớp **9 / 29 / 75** mã theo PDF |
| 7 | Q09 Shared Group Immunity | `Q01=["footwear", "lighting"], Q09="female"` | Giày chỉ còn nhãn `female`, Đèn (`lighting`) giữ nguyên đủ 4 mã |
| 8 | Live Preview Parity & Q01 Reset | So sánh `previewFinderMatch` với `submitFinderAnswers`; bỏ chọn nhóm ở `Q01` | `preview.matchedCount === recommendations.products.length`; dọn sạch câu rẽ nhánh ẩn |
