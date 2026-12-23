export type GearGroup =
  | "backpack"
  | "footwear"
  | "clothing"
  | "wearable_accessory"
  | "tent"
  | "sleeping_bag"
  | "pole"
  | "lighting"
  | "hydration"
  | "accessory"

export type SpecFilters = {
  group: GearGroup
  activity_tags?: string[]
  weather_tags?: string[]
  rain_levels?: string[]
  water_protection?: string[]
  audience_tags?: string[]
  capacity_l?: number | null
  weight_max_g?: number | null
  tent_capacity_people?: number | null
  sleep_comfort_c?: number | null
  ip_rating?: string | null
}

export type CatalogVariant = {
  id: string
  sku: string
  title: string
  size: string | null
  color: string | null
  price: number
  stock: number
}

export type CatalogProduct = {
  id: string
  medusaId?: string
  catalogId?: string
  handle: string
  name: string
  brand: string
  gearGroup: GearGroup
  categoryName: string
  activity: string | null
  activities: string[]
  price: number
  stock: number
  description: string
  thumbnail: string
  images: string[]
  variants: CatalogVariant[]
  specFilters: SpecFilters | null
  rating?: number
  reviewCount?: number
}

export type ComboActivity = "hiking" | "trekking" | "camping"

export type ComboComponent = {
  productId: string
  name: string
  image: string
  price: number
  quantity: number
  categoryGroup?: string
}

export type Combo = {
  id: string
  variantId: string
  handle: string
  title: string
  subtitle: string
  description: string
  activity: ComboActivity
  image: string
  price: number
  originalPrice: number
  savings: number
  discountPercentage: number
  isAvailable: boolean
  components: ComboComponent[]
  rating?: number
  reviewCount?: number
}

export type CartLine = {
  id: string
  productId?: string
  name: string
  image: string
  price: number
  quantity: number
  sku: string
  variantSize?: string
  variantColor?: string
  bundleId?: string
  bundleSource?: "finder" | "preset"
  discountAmount?: number
  bulky: boolean
}

export type FinderAnswers = {
  gear_groups: string[]
  activity: string
  weather: string
  water_need: string
  max_item_weight: string
  capacity_backpack: string
  capacity_hydration: string
  tent_occupancy: string
  night_temperature: string
  audience: string
  max_item_price: string
}
