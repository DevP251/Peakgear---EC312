import type { CatalogProduct, FinderAnswers, GearGroup } from "@/lib/types"

export const GEAR_GROUP_LABELS: Record<string, string> = {
  backpack: "Balo và ba lô nhỏ",
  footwear: "Giày và sandal",
  clothing: "Quần áo và áo mưa",
  wearable_accessory: "Mũ, kính, găng, khăn và tất",
  tent: "Lều",
  sleeping_bag: "Túi ngủ",
  pole: "Gậy leo núi",
  lighting: "Đèn đội đầu và đèn pin",
  hydration: "Bình nước và giữ nhiệt",
  accessory: "Túi trùm, túi phụ và đồ dùng khác",
  any: "Tất cả các nhóm",
}

export const EMPTY_FINDER_ANSWERS: FinderAnswers = {
  gear_groups: [],
  activity: "any",
  weather: "any",
  water_need: "any",
  max_item_weight: "any",
  capacity_backpack: "b_any",
  capacity_hydration: "h_any",
  tent_occupancy: "any",
  night_temperature: "any",
  audience: "any",
  max_item_price: "any",
}

type FinderOption = { value: string; label: string; exclusive?: boolean }

type ChoiceStep = {
  id: Exclude<keyof FinderAnswers, "capacity_backpack" | "capacity_hydration">
  title: string
  hint: string
  mode: "single" | "multi"
  options: FinderOption[]
}

type CapacityStep = {
  id: "capacity"
  title: string
  hint: string
  mode: "capacity"
  sections: {
    key: "capacity_backpack" | "capacity_hydration"
    title: string
    options: FinderOption[]
  }[]
}

export type FinderStep = ChoiceStep | CapacityStep

const WEIGHT_LIMITS: Record<string, number> = {
  max_250: 250,
  max_500: 500,
  max_1000: 1000,
  max_2000: 2000,
}

const PRICE_LIMITS: Record<string, number> = {
  price_250000: 250000,
  price_500000: 500000,
  price_1000000: 1000000,
  price_1500000: 1500000,
}

const TENT_PEOPLE_MIN: Record<string, number> = {
  people_1: 1,
  people_2: 2,
  people_3: 3,
  people_4: 4,
}

const AUDIENCE_SCOPED = new Set<string>(["backpack", "footwear", "clothing", "wearable_accessory"])

const GEAR_OPTIONS: FinderOption[] = [
  { value: "backpack", label: "Balo và ba lô nhỏ" },
  { value: "footwear", label: "Giày và sandal" },
  { value: "clothing", label: "Quần áo và áo mưa" },
  { value: "wearable_accessory", label: "Mũ, kính, găng, khăn và tất" },
  { value: "tent", label: "Lều" },
  { value: "sleeping_bag", label: "Túi ngủ" },
  { value: "pole", label: "Gậy leo núi" },
  { value: "lighting", label: "Đèn đội đầu và đèn pin" },
  { value: "hydration", label: "Bình nước và giữ nhiệt" },
  { value: "accessory", label: "Túi trùm, túi phụ và đồ dùng khác" },
  { value: "any", label: "Tất cả các nhóm", exclusive: true },
]

function hasAnyOrGroup(groups: string[], targets: string[]): boolean {
  if (groups.length === 0 || groups.includes("any")) return true
  return groups.some((group) => targets.includes(group))
}

function branchSelected(groups: string[], targets: string[]): boolean {
  if (groups.length === 0) return false
  if (groups.includes("any")) return true
  return groups.some((group) => targets.includes(group))
}

export function visibleFinderSteps(answers: FinderAnswers): FinderStep[] {
  const groups = answers.gear_groups
  const steps: FinderStep[] = [
    {
      id: "gear_groups",
      title: "Bạn muốn tìm những loại trang bị nào?",
      hint: "Chọn một hoặc nhiều nhóm. Tất cả các nhóm là lựa chọn riêng.",
      mode: "multi",
      options: GEAR_OPTIONS,
    },
    {
      id: "activity",
      title: "Bạn dùng trang bị cho hoạt động gì?",
      hint: "Lọc theo hoạt động nhà sản xuất ghi trên sản phẩm.",
      mode: "single",
      options: [
        { value: "hiking", label: "Hiking, leo núi dã ngoại" },
        { value: "trekking", label: "Trekking, đi bộ đường dài" },
        { value: "snow_hiking", label: "Leo núi trên tuyết" },
        { value: "camping", label: "Cắm trại" },
        { value: "any", label: "Mọi hoạt động" },
      ],
    },
    {
      id: "weather",
      title: "Bạn dự kiến gặp thời tiết nào?",
      hint: "Đối chiếu nhãn thời tiết trên thông số sản phẩm.",
      mode: "single",
      options: [
        { value: "dry_fair", label: "Khô hoặc thời tiết tốt" },
        { value: "cool_mild", label: "Mát hoặc ôn hòa" },
        { value: "cold", label: "Trời lạnh" },
        { value: "rain", label: "Trời mưa" },
        { value: "windy", label: "Có gió" },
        { value: "any", label: "Không yêu cầu" },
      ],
    },
    {
      id: "water_need",
      title: "Bạn cần mức chống nước nào?",
      hint: "Chống thấm, chỉ kháng nước, hoặc không chống thấm.",
      mode: "single",
      options: [
        { value: "waterproof", label: "Có ghi chống thấm nước" },
        { value: "resistant_only", label: "Chỉ kháng nước" },
        { value: "not_waterproof", label: "Có ghi không chống thấm" },
        { value: "any", label: "Không yêu cầu" },
      ],
    },
    {
      id: "max_item_weight",
      title: "Mỗi món nặng tối đa bao nhiêu?",
      hint: "Lấy cận trên nếu sản phẩm ghi một khoảng trọng lượng.",
      mode: "single",
      options: [
        { value: "max_250", label: "Tối đa 250 g" },
        { value: "max_500", label: "Tối đa 500 g" },
        { value: "max_1000", label: "Tối đa 1 kg" },
        { value: "max_2000", label: "Tối đa 2 kg" },
        { value: "any", label: "Không yêu cầu" },
      ],
    },
  ]

  const capacitySections: CapacityStep["sections"] = []
  if (branchSelected(groups, ["backpack"])) {
    capacitySections.push({
      key: "capacity_backpack",
      title: "Dung tích balo",
      options: [
        { value: "b_up_to_10", label: "Từ 10 L trở xuống" },
        { value: "b_10_20", label: "Trên 10 đến 20 L" },
        { value: "b_21_30", label: "21–30 L" },
        { value: "b_31_40", label: "31–40 L" },
        { value: "b_exact_20", label: "Đúng 20 L" },
        { value: "b_any", label: "Dung tích nào cũng được" },
      ],
    })
  }
  if (branchSelected(groups, ["hydration"])) {
    capacitySections.push({
      key: "capacity_hydration",
      title: "Dung tích bình nước",
      options: [
        { value: "h_under_05", label: "Dưới 0,5 L" },
        { value: "h_05_1", label: "Từ 0,5 đến dưới 1 L" },
        { value: "h_1_plus", label: "Từ 1 L" },
        { value: "h_any", label: "Dung tích nào cũng được" },
      ],
    })
  }
  if (capacitySections.length > 0) {
    steps.push({
      id: "capacity",
      title: "Bạn cần dung tích bao nhiêu?",
      hint: "Chỉ áp cho balo hoặc bình nước. Nhóm khác không bị bước này giới hạn.",
      mode: "capacity",
      sections: capacitySections,
    })
  }

  if (branchSelected(groups, ["tent"])) {
    steps.push({
      id: "tent_occupancy",
      title: "Có bao nhiêu người ngủ chung một lều?",
      hint: "Chỉ áp cho nhóm lều.",
      mode: "single",
      options: [
        { value: "people_1", label: "1 người" },
        { value: "people_2", label: "2 người" },
        { value: "people_3", label: "3 người" },
        { value: "people_4", label: "4 người trở lên" },
        { value: "any", label: "Chưa biết số người" },
      ],
    })
  }

  if (branchSelected(groups, ["sleeping_bag"])) {
    steps.push({
      id: "night_temperature",
      title: "Nhiệt độ thấp nhất lúc ngủ khoảng bao nhiêu?",
      hint: "Đối chiếu ngưỡng Comfort của túi ngủ.",
      mode: "single",
      options: [
        { value: "comfort_20", label: "Từ 20°C trở lên" },
        { value: "comfort_10", label: "10 đến dưới 20°C" },
        { value: "comfort_5", label: "5 đến dưới 10°C" },
        { value: "below_5", label: "Dưới 5°C" },
        { value: "any", label: "Chưa rõ nhiệt độ" },
      ],
    })
  }

  if (branchSelected(groups, ["backpack", "footwear", "clothing", "wearable_accessory"])) {
    steps.push({
      id: "audience",
      title: "Bạn đang chọn trang bị cho ai?",
      hint: "Lều, túi ngủ, gậy, đèn và bình nước không bị bước này giới hạn.",
      mode: "single",
      options: [
        { value: "male", label: "Theo nhãn nam" },
        { value: "female", label: "Theo nhãn nữ" },
        { value: "adult", label: "Người lớn, mọi form" },
        { value: "child", label: "Trẻ em" },
        { value: "any", label: "Mọi đối tượng" },
      ],
    })
  }

  steps.push({
    id: "max_item_price",
    title: "Bạn muốn chi tối đa bao nhiêu cho mỗi món?",
    hint: "Giá niêm yết bằng VND, không nhân 100.",
    mode: "single",
    options: [
      { value: "price_250000", label: "Tối đa 250.000 đ" },
      { value: "price_500000", label: "Tối đa 500.000 đ" },
      { value: "price_1000000", label: "Tối đa 1.000.000 đ" },
      { value: "price_1500000", label: "Tối đa 1.500.000 đ" },
      { value: "any", label: "Chưa đặt trần" },
    ],
  })

  return steps
}

export function toggleGearGroup(current: string[], value: string, exclusive?: boolean): string[] {
  if (exclusive) {
    return current.length === 1 && current[0] === value ? [] : [value]
  }
  const withoutAny = current.filter((item) => item !== "any")
  if (withoutAny.includes(value)) return withoutAny.filter((item) => item !== value)
  return [...withoutAny, value]
}

function matchesFinder(product: CatalogProduct, answers: FinderAnswers): boolean {
  const spec = product.specFilters
  if (!spec) return false

  if (answers.gear_groups.length > 0 && !answers.gear_groups.includes("any")) {
    if (!answers.gear_groups.includes(spec.group)) return false
  }

  if (answers.activity !== "any") {
    if (!spec.activity_tags?.includes(answers.activity)) return false
  }

  if (answers.weather !== "any") {
    const tags = spec.weather_tags || []
    if (answers.weather === "dry_fair" && !tags.includes("dry") && !tags.includes("fair")) return false
    if (answers.weather === "cool_mild" && !tags.includes("cool") && !tags.includes("mild")) return false
    if (answers.weather === "cold" && !tags.includes("cold")) return false
    if (answers.weather === "rain") {
      const hasRain = Array.isArray(spec.rain_levels) && spec.rain_levels.length >= 1
      if (!tags.includes("rainy") && !hasRain) return false
    }
    if (answers.weather === "windy" && !tags.includes("windy")) return false
  }

  if (answers.water_need !== "any") {
    const protection = spec.water_protection || []
    if (answers.water_need === "waterproof" && !protection.includes("waterproof")) return false
    if (
      answers.water_need === "resistant_only" &&
      (!protection.includes("water_resistant") || protection.includes("waterproof"))
    ) {
      return false
    }
    if (
      answers.water_need === "not_waterproof" &&
      (!protection.includes("not_waterproof") || protection.includes("waterproof"))
    ) {
      return false
    }
  }

  if (answers.max_item_weight !== "any") {
    const maxGrams = WEIGHT_LIMITS[answers.max_item_weight]
    if (maxGrams !== undefined && (spec.weight_max_g == null || spec.weight_max_g > maxGrams)) return false
  }

  if (hasAnyOrGroup(answers.gear_groups, ["backpack"]) && answers.capacity_backpack !== "b_any" && spec.group === "backpack") {
    const capacity = spec.capacity_l
    if (capacity == null) return false
    if (answers.capacity_backpack === "b_up_to_10" && !(capacity <= 10)) return false
    if (answers.capacity_backpack === "b_10_20" && !(capacity > 10 && capacity <= 20)) return false
    if (answers.capacity_backpack === "b_21_30" && !(capacity >= 21 && capacity <= 30)) return false
    if (answers.capacity_backpack === "b_31_40" && !(capacity >= 31 && capacity <= 40)) return false
    if (answers.capacity_backpack === "b_exact_20" && capacity !== 20) return false
  }

  if (
    hasAnyOrGroup(answers.gear_groups, ["hydration"]) &&
    answers.capacity_hydration !== "h_any" &&
    spec.group === "hydration"
  ) {
    const capacity = spec.capacity_l
    if (capacity == null) return false
    if (answers.capacity_hydration === "h_under_05" && !(capacity < 0.5)) return false
    if (answers.capacity_hydration === "h_05_1" && !(capacity >= 0.5 && capacity < 1)) return false
    if (answers.capacity_hydration === "h_1_plus" && !(capacity >= 1)) return false
  }

  if (hasAnyOrGroup(answers.gear_groups, ["tent"]) && answers.tent_occupancy !== "any" && spec.group === "tent") {
    const minPeople = TENT_PEOPLE_MIN[answers.tent_occupancy]
    if (minPeople !== undefined && (spec.tent_capacity_people == null || spec.tent_capacity_people < minPeople)) {
      return false
    }
  }

  if (
    hasAnyOrGroup(answers.gear_groups, ["sleeping_bag"]) &&
    answers.night_temperature !== "any" &&
    spec.group === "sleeping_bag"
  ) {
    const comfort = spec.sleep_comfort_c
    if (comfort == null) return false
    if (answers.night_temperature === "comfort_20" && !(comfort <= 20)) return false
    if (answers.night_temperature === "comfort_10" && !(comfort <= 10)) return false
    if (answers.night_temperature === "comfort_5" && !(comfort <= 5)) return false
    if (answers.night_temperature === "below_5" && !(comfort < 5)) return false
  }

  if (
    hasAnyOrGroup(answers.gear_groups, ["backpack", "footwear", "clothing", "wearable_accessory"]) &&
    answers.audience !== "any" &&
    AUDIENCE_SCOPED.has(spec.group)
  ) {
    const audience = spec.audience_tags || []
    if (answers.audience === "male" && !audience.includes("male")) return false
    if (answers.audience === "female" && !audience.includes("female")) return false
    if (answers.audience === "adult" && !audience.some((tag) => tag === "adult" || tag === "male" || tag === "female")) {
      return false
    }
    if (answers.audience === "child" && !audience.includes("child")) return false
  }

  if (answers.max_item_price !== "any") {
    const maxPrice = PRICE_LIMITS[answers.max_item_price]
    if (maxPrice !== undefined && product.price > maxPrice) return false
  }

  return true
}

export type FinderGroup = {
  group: GearGroup | string
  groupName: string
  options: CatalogProduct[]
  defaultProductId: string
}

export function filterFinderProducts(products: CatalogProduct[], answers: FinderAnswers): CatalogProduct[] {
  return products.filter((product) => matchesFinder(product, answers))
}

export function buildFinderGroups(products: CatalogProduct[]): FinderGroup[] {
  const byGroup = new Map<string, CatalogProduct[]>()
  for (const product of products) {
    const group = product.specFilters?.group
    if (!group) continue
    const list = byGroup.get(group)
    if (list) list.push(product)
    else byGroup.set(group, [product])
  }
  if (byGroup.size < 3) return []

  const groups: FinderGroup[] = []
  for (const [group, options] of byGroup) {
    const sorted = [...options].sort((left, right) => {
      const stockRank = Number(right.stock > 0) - Number(left.stock > 0)
      if (stockRank !== 0) return stockRank
      return right.price - left.price || left.id.localeCompare(right.id)
    })
    groups.push({
      group,
      groupName: GEAR_GROUP_LABELS[group] || group,
      options: sorted,
      defaultProductId: sorted[0].id,
    })
  }
  return groups
}

export function quoteFinderBundle(prices: number[]) {
  const subtotal = prices.reduce((sum, price) => sum + price, 0)
  const discount = Math.round((subtotal * 10) / 100)
  return { subtotal, discount, total: subtotal - discount, rate: 10 }
}
