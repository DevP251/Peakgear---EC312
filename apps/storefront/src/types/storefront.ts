// ─────────────────────────────────────────────────────────────────────────────
// Storefront & MedusaJS v2 Decoupled Types
// ─────────────────────────────────────────────────────────────────────────────

export type StockStatus = 'instock' | 'lowstock' | 'outofstock'

export interface CategoryInfo {
  id: string
  name: string
  subCategory?: string
  type?: string
}

export interface SpecItem {
  label: string
  value: string
}

export type GearGroup =
  | 'backpack'
  | 'footwear'
  | 'clothing'
  | 'wearable_accessory'
  | 'tent'
  | 'sleeping_bag'
  | 'pole'
  | 'lighting'
  | 'hydration'
  | 'accessory'

export interface SpecFilters {
  group: GearGroup
  activity_tags?: string[]
  weather_tags?: string[]
  rain_levels?: string[]
  water_protection?: string[]
  surface_tags?: string[]
  audience_tags?: string[]
  capacity_l?: number | null
  compatible_capacity_l_min?: number | null
  compatible_capacity_l_max?: number | null
  weight_min_g?: number | null
  weight_max_g?: number | null
  weight_basis?: string | null
  tent_capacity_people?: number | null
  sleep_comfort_c?: number | null
  ip_rating?: string | null
}

export interface OtherColorOption {
  model_id: string
  color: string
  image?: string
  url?: string
}

export interface ProductVariant {
  id: string
  sku: string
  title: string
  color?: string | null
  size?: string | null
  price: number
  regularPrice?: number
  stock: number
  image?: string
}

export interface VariantOptions {
  colors: string[]
  sizes: string[]
}

export interface Product {
  id: string
  medusaId?: string
  sku: string
  rawSku?: string
  handle: string
  slug?: string
  name: string
  title?: string
  brand: string
  category: CategoryInfo
  activity?: string
  activities: string[]
  price: number
  originalPrice?: number
  regularPrice: number
  compare_at_price?: number | null
  currency?: string
  discountPercentage: number
  onSale: boolean
  badge?: string | null
  rating?: number
  reviewCount?: number
  stock: number
  stockStatus: StockStatus
  availability?: string
  weightGrams: number
  weightFormatted?: string
  color?: string
  color_hex?: string
  sizes?: string[]
  materials?: string[]
  other_colors?: OtherColorOption[]
  variant_skus?: string[]
  images: string[]
  thumbnail?: string
  description: string
  shortDescription?: string
  highlights?: string[]
  specs?: Record<string, string | undefined>
  specsList?: SpecItem[]
  variantOptions?: VariantOptions
  variants?: ProductVariant[]
  source?: 'decathlon' | 'fanfan'
  tags?: string[]
  hasSpecFilters?: boolean
  spec_filters?: SpecFilters
  isHidden?: boolean
}

export interface Collection {
  id: string
  handle: string
  title: string
  description: string
  bannerImage?: string
  itemCount?: number
}

export type BundleCategoryGroup = 'pack' | 'shelter' | 'sleep' | 'cook' | 'safety'

export interface BundleComponent {
  productId: string
  name: string
  title?: string
  image: string
  thumbnail?: string
  price: number
  originalPrice?: number
  weightGrams?: number
  weightFormatted?: string
  required: boolean
  quantity: number
  categoryGroup?: BundleCategoryGroup
  groupName?: string
  alternativeProductIds?: string[]
  alternativeProducts?: Product[]
  selectedVariant?: ProductVariant | null
}

export interface Bundle {
  id: string
  rating?: number
  reviewCount?: number
  variantId?: string
  handle: string
  title: string
  subtitle: string
  description: string
  useCase: string
  category?: string
  activity: 'trekking' | 'hiking' | 'camping'
  tier?: 'day_hike' | 'weekend_trek' | 'alpine_summit' | 'basecamp_comfort'
  image: string
  price: number
  bundlePrice?: number
  originalPrice: number
  savings: number
  savingsAmount?: number
  discountPercentage: number
  discountPercent?: number
  tierDiscountRate?: number
  totalWeightGrams: number
  totalWeightFormatted?: string
  isCustomizable: boolean
  isAvailable: boolean
  isPopular?: boolean
  components: BundleComponent[]
  features?: {
    pack: string
    shelter: string
    sleep: string
    cook: string
    safety: string
  }
}

export interface CartItem {
  id: string
  productId: string
  sku: string
  name: string
  title?: string
  image: string
  thumbnail?: string
  price: number
  unitPrice?: number
  quantity: number
  variantColor?: string
  variantSize?: string
  weightGrams?: number
  weightFormatted?: string
  bundleId?: string
  bundleTitle?: string
  bundleSource?: 'finder' | 'preset'
  medusaLineId?: string
  discountAmount?: number
  bundleDiscountRate?: number
  bulky?: boolean
  product?: Product
}

export interface Cart {
  id: string
  items: CartItem[]
  subtotal: number
  shipping: number
  shippingFee?: number
  total: number
  itemCount?: number
  bundleDiscount?: number
  freeShippingThreshold: number
  shippingCode?: 'standard' | 'bulky'
  isFreeShipping: boolean
  amountForFreeShipping: number
  vatAmount: number
}

export type FinderQuestionType = 'single_select' | 'multi_select' | 'range' | 'number' | 'boolean' | 'info'

export interface FinderOption {
  value: string
  label: string
  description?: string
  icon?: string
  tag?: string
  exclusive?: boolean
}

export interface FinderQuestionDependsOn {
  questionId: string
  value: string | number | boolean | string[]
  operator?: 'equals' | 'in' | 'not_equals' | 'includesAny'
}

export interface FinderQuestionGroup {
  id: string
  title: string
  subtitle?: string
  dependsOn?: FinderQuestionDependsOn
  options: FinderOption[]
}

export interface FinderQuestion {
  id: string
  step: number
  eyebrow: string
  title: string
  subtitle?: string
  description: string
  technicalNote?: string
  type: FinderQuestionType
  required: boolean
  options?: FinderOption[]
  groups?: FinderQuestionGroup[]
  min?: number
  max?: number
  stepSize?: number
  unit?: string
  defaultValue?: string | number | boolean | string[]
  infoContent?: string
  dependsOn?: FinderQuestionDependsOn
}

export interface FinderRecommendedProduct {
  slotId: string
  slotName: string
  group?: GearGroup
  product: Product
  reasons: string[]
  reasonTags?: string[]
  reasonText?: string
}

export interface FinderRelaxationSuggestion {
  id: string
  label: string
  description: string
  patch: Record<string, unknown>
  estimatedCount: number
}

export interface FinderNearMatchProduct {
  product: Product
  group: GearGroup
  groupName: string
  mismatchNotes: string[]
}

export interface FinderPreviewResult {
  matchedCount: number
  totalSpecCatalogCount: number
  groupCounts: Record<string, number>
  activeBranches: {
    capacity_backpack: boolean
    capacity_hydration: boolean
    tent_occupancy: boolean
    night_temperature: boolean
    audience: boolean
  }
  narrowingCondition?: {
    questionId: string
    label: string
  } | null
  relaxationSuggestions: FinderRelaxationSuggestion[]
}

export interface FinderRecommendations {
  id?: string
  isFallback?: boolean
  appliedAnswers?: Record<string, string | string[]>
  groupCounts?: Record<string, number>
  relaxationSuggestions?: FinderRelaxationSuggestion[]
  nearMatchProducts?: FinderNearMatchProduct[]
  summary: {
    packVolume: string
    totalEstimatedWeightGrams: number
    totalEstimatedWeightFormatted?: string
    weatherFit: string
    rationale: string
    matchedCount?: number
    appliedGroups?: string[]
    emptyHint?: string
    userChoices?: Array<{ label: string; valueText: string; questionId?: string; removableKey?: string; removeValue?: string }>
  }
  products: FinderRecommendedProduct[]
  bundles: Array<Bundle & { reasons?: string[]; reasonTags?: string[]; reasonText?: string }>
}

export interface OrderItem {
  lineId?: string
  productId?: string
  sku?: string
  title: string
  quantity: number
  unit_price: number
  thumbnail?: string
  bundleId?: string
  bundleTitle?: string
  bundleDiscountRate?: number
  isCombo?: boolean
}

export interface ShippingOption {
  id: string
  name: string
  description?: string
  price: number
  estimatedDelivery: string
}

export interface CheckoutTotals {
  subtotal: number
  discountTotal: number
  shippingTotal: number
  total: number
  vatAmount: number
}

export interface OrderCustomer {
  customerId?: string
  email: string
  first_name: string
  phone: string
}

export interface OrderAddress {
  first_name: string
  address_1: string
  city: string
  province: string
  postal_code: string
  country_code: string
  phone: string
}

export interface OrderVatInvoice {
  companyName: string
  taxId: string
  email: string
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled' | 'returned' | 'partially_returned' | 'return_requested'

export interface OrderTracking {
  trackingNumber: string
  trackingUrl: string | null
  shippedAt: string | null
  deliveredAt: string | null
}

export interface Order {
  id: string
  createdAt: string
  status: OrderStatus
  customer: OrderCustomer
  shipping_address: OrderAddress
  items: OrderItem[]
  shipping_method: {
    name: string
    price: number
  }
  payment_method: string
  payment_status?: string
  subtotal: number
  discount_total: number
  shipping_total: number
  vat_total?: number
  total: number
  note?: string
  vatInvoice?: OrderVatInvoice
  tracking?: OrderTracking[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Auth, Customer Profile & Admin Operational Types (Zero Password Fields)
// ─────────────────────────────────────────────────────────────────────────────
export type UserRole = 'customer'

export interface UserAddress {
  province: string
  district: string
  ward: string
  address: string
}

export interface SafeUserSession {
  id: string
  email: string
  fullName: string
  phone?: string
  role: UserRole
  createdAt: string
  sessionToken: string
  defaultAddress?: UserAddress
}

export interface RegisterCustomerPayload {
  fullName: string
  email: string
  phone: string
  password: string
  agreeTerms: boolean
}

export interface UpdateProfilePayload {
  fullName: string
  phone: string
  defaultAddress?: UserAddress
}

export interface AdminCustomerRecord {
  id: string
  email: string
  fullName: string
  phone?: string
  createdAt: string
  orderCount: number
  totalSpent: number
  defaultAddress?: UserAddress
}

export interface AdminActivityBreakdown {
  activity: 'trekking' | 'hiking' | 'camping'
  label: string
  productCount: number
  revenue: number
  sharePercent: number
}

export interface AdminDashboardMetrics {
  netRevenue: number
  totalOrders: number
  pendingOrdersCount: number
  confirmedOrdersCount: number
  shippingOrdersCount: number
  completedOrdersCount: number
  aov: number
  finderCompletionRate: number
  activityBreakdown: AdminActivityBreakdown[]
  lowStockProducts: Product[]
  recentOrders: Order[]
}

export interface AdminProductUpdatePayload {
  price?: number
  stock?: number
  isHidden?: boolean
}

export interface AdminBundleUpdatePayload {
  isAvailable?: boolean
  isCustomizable?: boolean
  discountPercent?: number
}

export interface SiteOperationalSettings {
  companyName: string
  taxId: string
  headquartersAddress: string
  hotline: string
  email: string
  operatingHours: string
  freeShippingThreshold: number
  flatShippingFee: number
  expressShippingFee: number
  vatRate: number
}
