// ─────────────────────────────────────────────────────────────────────────────
// Mock Adapter Layer
// Implements full backend business logic for independent frontend operation.
// Calculates all pricing, discounts, shipping, inventory, and recommendations.
// ─────────────────────────────────────────────────────────────────────────────

import rawCatalog from '@/mocks/catalog.json'
import type {
  Product,
  Collection,
  Bundle,
  BundleComponent,
  FinderQuestion,
  FinderPreviewResult,
  FinderRelaxationSuggestion,
  FinderNearMatchProduct,
  FinderRecommendations,
  FinderRecommendedProduct,
  GearGroup,
  Cart,
  CartItem,
  Order,
  OrderStatus,
  ShippingOption,
  CheckoutTotals,
  SafeUserSession,
  RegisterCustomerPayload,
  UpdateProfilePayload,
  AdminCustomerRecord,
  AdminDashboardMetrics,
  AdminProductUpdatePayload,
  AdminBundleUpdatePayload,
  SiteOperationalSettings,
  UserRole,
} from '@/types/storefront'
import { SITE_LEGAL } from '@/config/site-legal'

const allProducts: Product[] = (rawCatalog as unknown as Product[]).map((p) => {
  const primaryActivity =
    p.activity ||
    p.activities?.find((a) => ['trekking', 'hiking', 'camping'].includes(a.toLowerCase())) ||
    p.activities?.[0]
  return {
    ...p,
    ...(primaryActivity ? { activity: primaryActivity } : {}),
  }
})

function filterProductsByCollection(list: Product[], collection?: string): Product[] {
  const col = (collection || '').trim().toLowerCase()
  if (!col || col === 'all' || col === 'tat-ca-san-pham' || col === 'default') {
    return list
  }
  if (['trekking', 'hiking', 'camping', 'outdoor'].includes(col)) {
    return list.filter((p) => (p.activities || []).some((a) => a.toLowerCase() === col))
  }
  return list.filter((p) => p.category?.id?.toLowerCase() === col)
}

function resolvePriceBounds(
  priceRange?: string,
  minPrice?: number,
  maxPrice?: number
): { min?: number; max?: number } {
  const range = (priceRange || '').trim().toLowerCase()
  let resolvedMin = minPrice
  let resolvedMax = maxPrice

  if (range && range !== 'all' && range !== 'default') {
    if (range === 'under-500k') {
      resolvedMax = resolvedMax ?? 500000
    } else if (range === '500k-1m') {
      resolvedMin = resolvedMin ?? 500000
      resolvedMax = resolvedMax ?? 1000000
    } else if (range === '1m-2m') {
      resolvedMin = resolvedMin ?? 1000000
      resolvedMax = resolvedMax ?? 2000000
    } else if (range === 'above-2m') {
      resolvedMin = resolvedMin ?? 2000000
    }
  }

  return { min: resolvedMin, max: resolvedMax }
}

function calculateBundleTierDiscount(itemCount: number): number {
  if (itemCount >= 5) return 20
  if (itemCount >= 4) return 15
  if (itemCount >= 3) return 10
  return 0
}

function resolveCategoryGroupForProduct(
  p: Product,
  explicitGroup?: BundleComponent['categoryGroup']
): NonNullable<BundleComponent['categoryGroup']> {
  if (explicitGroup) return explicitGroup
  const sfGroup = p.spec_filters?.group
  const nameLower = p.name.toLowerCase()
  if (sfGroup === 'sleeping_bag' || /túi ngủ|đệm|nệm|thảm|tấm lót|gối/.test(nameLower)) return 'sleep'
  if (sfGroup === 'tent' || /lều/.test(nameLower)) return 'shelter'
  if (sfGroup === 'backpack' || p.category.id === 'backpacks') return 'pack'
  if (sfGroup === 'lighting' || sfGroup === 'pole' || /đèn|gậy/.test(nameLower)) return 'safety'
  if (sfGroup === 'hydration' || p.category.id === 'cooking-tools' || /bếp|bình|cốc|ly|muỗng|nĩa|dao/.test(nameLower)) return 'cook'
  return 'safety'
}

const BUNDLE_GROUP_NAMES: Record<NonNullable<BundleComponent['categoryGroup']>, string> = {
  pack: '1. Balo & Mang vác',
  shelter: '2. Nơi trú ẩn & Lều trại',
  sleep: '3. Giấc ngủ & Đệm',
  cook: '4. Bếp & Ẩm thực',
  safety: '5. An toàn & Phụ kiện',
}

// ─────────────────────────────────────────────────────────────────────────────
// Collections Definition (Matching Specification)
// ─────────────────────────────────────────────────────────────────────────────
const COLLECTIONS: Collection[] = [
  {
    id: 'col-trekking',
    handle: 'trekking',
    title: 'Trang Bị Trekking & Leo Núi',
    description: 'Balo trợ lực, giày cao cổ chống trượt, gậy leo núi carbon và lều kỹ thuật cho các cung đường rừng núi hiểm trở.',
    itemCount: filterProductsByCollection(allProducts, 'trekking').length,
  },
  {
    id: 'col-hiking',
    handle: 'hiking',
    title: 'Trang Bị Hiking & Đi Bộ Dã Ngoại',
    description: 'Trang phục thoáng khí, balo nhẹ 15–30L và bình nước tiện lợi cho các chuyến đi dạo ngắm cảnh trong ngày.',
    itemCount: filterProductsByCollection(allProducts, 'hiking').length,
  },
  {
    id: 'col-camping',
    handle: 'camping',
    title: 'Trang Bị Cắm Trại & Basecamp',
    description: 'Lều cắm trại 2–4 người chống mưa, đệm hơi, túi ngủ giữ ấm, bếp gas dã ngoại và đèn pin cho đêm hạ trại trọn vẹn.',
    itemCount: filterProductsByCollection(allProducts, 'camping').length,
  },
]

// ─────────────────────────────────────────────────────────────────────────────
// Pre-Made Bundles Definition (Near Zero Standard)
// ─────────────────────────────────────────────────────────────────────────────
function findAlternatives(
  prod: Product,
  excludeIds: Set<string>,
  targetGroup: NonNullable<BundleComponent['categoryGroup']>
): Product[] {
  const isEligible = (p: Product) => p.id !== prod.id && !excludeIds.has(p.id) && p.stock > 0
  const semanticMatches = allProducts.filter(
    (p) => isEligible(p) && resolveCategoryGroupForProduct(p) === targetGroup
  )
  if (semanticMatches.length >= 3) {
    return semanticMatches.slice(0, 3)
  }
  const sameCategoryFallback = allProducts.filter(
    (p) => isEligible(p) && p.category.id === prod.category.id && !semanticMatches.some((s) => s.id === p.id)
  )
  return [...semanticMatches, ...sameCategoryFallback].slice(0, 3)
}

function buildBundleComponentItem(
  p: Product,
  req: boolean,
  group: NonNullable<BundleComponent['categoryGroup']>,
  groupName?: string,
  excludeIds: Set<string> = new Set()
): BundleComponent {
  const resolvedGroup = resolveCategoryGroupForProduct(p, group)
  const alts = findAlternatives(p, excludeIds, resolvedGroup)
  return {
    productId: p.id,
    name: p.name,
    title: p.title || p.name,
    image: p.thumbnail || p.images[0] || '/images/placeholder.svg',
    thumbnail: p.thumbnail || p.images[0] || '/images/placeholder.svg',
    price: p.price,
    originalPrice: p.price,
    weightGrams: p.weightGrams,
    weightFormatted: p.weightFormatted || `${p.weightGrams}g`,
    required: req,
    quantity: 1,
    categoryGroup: resolvedGroup,
    groupName: groupName || BUNDLE_GROUP_NAMES[resolvedGroup],
    alternativeProductIds: alts.map((a) => a.id),
    alternativeProducts: alts,
  }
}

function buildPresetBundles(): Bundle[] {
  const byId = (id: string, fallbackPred: (p: Product) => boolean): Product => {
    return allProducts.find((p) => p.id === id) || allProducts.find(fallbackPred) || allProducts[0]
  }

  // Bundle 1 (Ready-made, 3 fixed items, 10%)
  const p_pack_day = byId('dec-8529024', (p) => p.category.id === 'backpacks' && p.weightGrams < 600)
  const p_bottle = byId('dec-8914321', (p) => p.name.toLowerCase().includes('bình nước'))
  const p_lamp = byId('dec-8505682', (p) => p.name.toLowerCase().includes('đèn'))

  // Bundle 2 (Customizable, 5 items, 20%)
  const p_pack_trek = byId('dec-8787845', (p) => p.category.id === 'backpacks' && p.price > 800000)
  const p_tent_2p = byId('dec-8513471', (p) => p.category.id === 'camping-tents' && p.name.includes('Lều') && p.name.includes('2'))
  const p_mat = byId('fan-nh2650ws036-grn', (p) => /tấm lót ngủ|đệm|thảm/i.test(p.name))
  const p_stove = byId('fan-nh2550cf010-blk', (p) => p.name.toLowerCase().includes('bếp'))
  const p_pole = byId('dec-8807204', (p) => p.name.toLowerCase().includes('gậy'))

  // Bundle 3 (Customizable, 4 items, 15%)
  const p_pack_pro = byId('fan-nh2650xb017-ngl', (p) => p.category.id === 'backpacks' && p.price > 1500000)
  const p_tent_pro = byId('fan-nh17t012-t-gy10', (p) => p.name.toLowerCase().includes('lều') && p.price > 2000000)
  const p_sleep_pro = byId('dec-8799899', (p) => p.name.toLowerCase().includes('túi ngủ') && p.spec_filters?.sleep_comfort_c === 5)
  const p_cook_pro = byId('fan-ne20253', (p) => p.category.id === 'cooking-tools' && p.price > 500000)

  // Bundle 4 (Customizable, 4 items, 15%)
  const p_tent_fam = byId('dec-8553542', (p) => p.name.toLowerCase().includes('lều') && p.name.includes('3'))
  const p_bag_fam = byId('fan-nh2450xb015-60b', (p) => p.category.id === 'backpacks' && p.name.toLowerCase().includes('túi'))
  const p_mat_fam = byId('fan-nh2550ws025-s3g', (p) => p.name.toLowerCase().includes('nệm'))
  const p_cook_fam = byId('fan-ne20171', (p) => p.category.id === 'cooking-tools' && p.price > 1000000)

  // Bundle 1 (Ready-made, 3 fixed items, 10% discount)
  const b1_prods = [
    { p: p_pack_day, req: true, group: 'pack' as const, groupName: '1. Balo & Mang vác' },
    { p: p_bottle, req: true, group: 'cook' as const, groupName: '4. Bếp & Ẩm thực' },
    { p: p_lamp, req: true, group: 'safety' as const, groupName: '5. An toàn & Phụ kiện' },
  ]
  const b1_ids = new Set(b1_prods.map((x) => x.p.id))
  const b1_rate = calculateBundleTierDiscount(b1_prods.length) // 10%
  const b1_orig = b1_prods.reduce((a, b) => a + b.p.price, 0)
  const b1_price = Math.round(b1_orig * (1 - b1_rate / 100))

  // Bundle 2 (Customizable, 5 items -> 20% discount)
  const b2_prods = [
    { p: p_pack_trek, req: true, group: 'pack' as const, groupName: '1. Balo & Mang vác' },
    { p: p_tent_2p, req: true, group: 'shelter' as const, groupName: '2. Nơi trú ẩn & Lều trại' },
    { p: p_mat, req: false, group: 'sleep' as const, groupName: '3. Giấc ngủ & Đệm' },
    { p: p_stove, req: false, group: 'cook' as const, groupName: '4. Bếp & Ẩm thực' },
    { p: p_pole, req: false, group: 'safety' as const, groupName: '5. An toàn & Phụ kiện' },
  ]
  const b2_ids = new Set(b2_prods.map((x) => x.p.id))
  const b2_rate = calculateBundleTierDiscount(b2_prods.length) // 20%
  const b2_orig = b2_prods.reduce((a, b) => a + b.p.price, 0)
  const b2_price = Math.round(b2_orig * (1 - b2_rate / 100))

  // Bundle 3 (Customizable, 4 items -> 15% discount)
  const b3_prods = [
    { p: p_pack_pro, req: true, group: 'pack' as const, groupName: '1. Balo & Mang vác' },
    { p: p_tent_pro, req: true, group: 'shelter' as const, groupName: '2. Nơi trú ẩn & Lều trại' },
    { p: p_sleep_pro, req: false, group: 'sleep' as const, groupName: '3. Giấc ngủ & Đệm' },
    { p: p_cook_pro, req: false, group: 'cook' as const, groupName: '4. Bếp & Ẩm thực' },
  ]
  const b3_ids = new Set(b3_prods.map((x) => x.p.id))
  const b3_rate = calculateBundleTierDiscount(b3_prods.length) // 15%
  const b3_orig = b3_prods.reduce((a, b) => a + b.p.price, 0)
  const b3_price = Math.round(b3_orig * (1 - b3_rate / 100))

  // Bundle 4 (Customizable, 4 items -> 15% discount)
  const b4_prods = [
    { p: p_tent_fam, req: true, group: 'shelter' as const, groupName: '2. Nơi trú ẩn & Lều trại' },
    { p: p_bag_fam, req: false, group: 'pack' as const, groupName: '1. Balo & Mang vác' },
    { p: p_mat_fam, req: false, group: 'sleep' as const, groupName: '3. Giấc ngủ & Đệm' },
    { p: p_cook_fam, req: false, group: 'cook' as const, groupName: '4. Bếp & Ẩm thực' },
  ]
  const b4_ids = new Set(b4_prods.map((x) => x.p.id))
  const b4_rate = calculateBundleTierDiscount(b4_prods.length) // 15%
  const b4_orig = b4_prods.reduce((a, b) => a + b.p.price, 0)
  const b4_price = Math.round(b4_orig * (1 - b4_rate / 100))

  return [
    {
      id: 'bundle-day-hike',
      handle: 'goi-day-hike-gon-nhe',
      title: 'Gói Day-Hike Gọn Nhẹ',
      subtitle: 'Hệ thống thiết yếu cho các chuyến đi bộ và leo đồi trong ngày (dưới 15km).',
      description: 'Gồm balo gọn nhẹ, bình nước thể thao rảnh tay và đèn pin chiếu sáng an toàn cho hành trình trong ngày.',
      useCase: 'Cung đường Hàm Lợn, Mộc Châu, Núi Bà Đen đi và về trong ngày.',
      activity: 'hiking',
      tier: 'day_hike',
      image: p_pack_day.thumbnail || p_pack_day.images[0] || '/images/placeholder.svg',
      price: b1_price,
      bundlePrice: b1_price,
      originalPrice: b1_orig,
      savings: b1_orig - b1_price,
      savingsAmount: b1_orig - b1_price,
      discountPercentage: b1_rate,
      discountPercent: b1_rate,
      tierDiscountRate: b1_rate,
      totalWeightGrams: b1_prods.reduce((a, b) => a + (b.p.weightGrams || 300), 0),
      totalWeightFormatted: `${(b1_prods.reduce((a, b) => a + (b.p.weightGrams || 300), 0) / 1000).toFixed(1)}kg`,
      isCustomizable: false,
      isAvailable: b1_prods.every((b) => b.p.stockStatus !== 'outofstock'),
      components: b1_prods.map((item) => buildBundleComponentItem(item.p, item.req, item.group, item.groupName, b1_ids)),
      features: {
        pack: `${p_pack_day.name} (${p_pack_day.weightFormatted || '470g'})`,
        shelter: '— (Không cần lều)',
        sleep: '— (Không cần đệm)',
        cook: `${p_bottle.name}`,
        safety: `${p_lamp.name}`,
      },
    },
    {
      id: 'bundle-weekend-trek',
      handle: 'goi-trekking-cuoi-tuan',
      title: 'Gói Trekking Cuối Tuần',
      subtitle: 'Bộ trang bị đầy đủ đạt chuẩn sinh tồn 2 ngày 1 đêm qua đêm trong rừng.',
      description: 'Gồm balo du lịch 40L, lều chống mưa 2 người, tấm lót ngủ cách nhiệt, bếp than gấp gọn và gậy leo núi.',
      useCase: 'Trekking Tà Năng - Phan Dũng, Bidoup, Tà Xùa; cắm trại qua đêm.',
      activity: 'trekking',
      tier: 'weekend_trek',
      image: p_pack_trek.thumbnail || p_pack_trek.images[0] || '/images/placeholder.svg',
      price: b2_price,
      bundlePrice: b2_price,
      originalPrice: b2_orig,
      savings: b2_orig - b2_price,
      savingsAmount: b2_orig - b2_price,
      discountPercentage: b2_rate,
      discountPercent: b2_rate,
      tierDiscountRate: b2_rate,
      totalWeightGrams: b2_prods.reduce((a, b) => a + (b.p.weightGrams || 800), 0),
      totalWeightFormatted: `${(b2_prods.reduce((a, b) => a + (b.p.weightGrams || 800), 0) / 1000).toFixed(1)}kg`,
      isCustomizable: true,
      isAvailable: b2_prods.every((b) => b.p.stockStatus !== 'outofstock'),
      isPopular: true,
      components: b2_prods.map((item) => buildBundleComponentItem(item.p, item.req, item.group, item.groupName, b2_ids)),
      features: {
        pack: `${p_pack_trek.name} (Khung trợ lực)`,
        shelter: `${p_tent_2p.name} (Chống mưa)`,
        sleep: `${p_mat.name} (Cách nhiệt R2.4)`,
        cook: `${p_stove.name} (Gấp gọn)`,
        safety: `${p_pole.name} (Hợp kim bền bỉ)`,
      },
    },
    {
      id: 'bundle-alpine-summit',
      handle: 'goi-chinh-phuc-chuyen-sau',
      title: 'Gói Chinh Phục Chuyên Sâu',
      subtitle: 'Cấu hình leo núi 4 mùa, chịu gió lạnh và thời tiết khắc nghiệt trên 2000m.',
      description: 'Balo kỹ thuật điều chỉnh lưng, lều Ultralight 2 lớp, túi ngủ Comfort 5°C và dụng cụ ăn titan siêu nhẹ.',
      useCase: 'Chinh phục Fansipan, Putaleng, Bạch Mộc Lương Tử mùa đông lạnh giá.',
      activity: 'trekking',
      tier: 'alpine_summit',
      image: p_pack_pro.thumbnail || p_pack_pro.images[0] || '/images/placeholder.svg',
      price: b3_price,
      bundlePrice: b3_price,
      originalPrice: b3_orig,
      savings: b3_orig - b3_price,
      savingsAmount: b3_orig - b3_price,
      discountPercentage: b3_rate,
      discountPercent: b3_rate,
      tierDiscountRate: b3_rate,
      totalWeightGrams: b3_prods.reduce((a, b) => a + (b.p.weightGrams || 1000), 0),
      totalWeightFormatted: `${(b3_prods.reduce((a, b) => a + (b.p.weightGrams || 1000), 0) / 1000).toFixed(1)}kg`,
      isCustomizable: true,
      isAvailable: b3_prods.every((b) => b.p.stockStatus !== 'outofstock'),
      components: b3_prods.map((item) => buildBundleComponentItem(item.p, item.req, item.group, item.groupName, b3_ids)),
      features: {
        pack: `${p_pack_pro.name} (Điều chỉnh size lưng)`,
        shelter: `${p_tent_pro.name} (Ultralight)`,
        sleep: `${p_sleep_pro.name} (Giữ nhiệt 5°C)`,
        cook: `${p_cook_pro.name} (Titan siêu nhẹ)`,
        safety: 'Khung nhôm 4 mùa chịu gió lớn',
      },
    },
    {
      id: 'bundle-basecamp-comfort',
      handle: 'goi-cam-trai-thu-gian',
      title: 'Gói Cắm Trại Thư Giãn',
      subtitle: 'Không gian sống tiện nghi ven hồ, gia đình và nhóm bạn sum họp dịp cuối tuần.',
      description: 'Lều 3 người thông thoáng, túi trống chống nước, nệm hơi tự phồng êm ái và bộ dụng cụ bếp cắm trại.',
      useCase: 'Hồ Trị An, Hàm Lợn, Ba Vì; cắm trại dã ngoại gia đình thư giãn.',
      activity: 'camping',
      tier: 'basecamp_comfort',
      image: p_tent_fam.thumbnail || p_tent_fam.images[0] || '/images/placeholder.svg',
      price: b4_price,
      bundlePrice: b4_price,
      originalPrice: b4_orig,
      savings: b4_orig - b4_price,
      savingsAmount: b4_orig - b4_price,
      discountPercentage: b4_rate,
      discountPercent: b4_rate,
      tierDiscountRate: b4_rate,
      totalWeightGrams: b4_prods.reduce((a, b) => a + (b.p.weightGrams || 1200), 0),
      totalWeightFormatted: `${(b4_prods.reduce((a, b) => a + (b.p.weightGrams || 1200), 0) / 1000).toFixed(1)}kg`,
      isCustomizable: true,
      isAvailable: b4_prods.every((b) => b.p.stockStatus !== 'outofstock'),
      components: b4_prods.map((item) => buildBundleComponentItem(item.p, item.req, item.group, item.groupName, b4_ids)),
      features: {
        pack: `${p_bag_fam.name} (Chống thấm)`,
        shelter: `${p_tent_fam.name} (3 người thoáng khí)`,
        sleep: `${p_mat_fam.name} (Tự phồng êm ái)`,
        cook: `${p_cook_fam.name} (Bộ bếp đầy đủ)`,
        safety: 'Dây neo phản quang & Vật liệu chịu nắng gió',
      },
    },
  ]
}

const PRESET_BUNDLES = buildPresetBundles()

// ─────────────────────────────────────────────────────────────────────────────
// Isolated Credential Vault (In-Memory ONLY — Never serialized to storage)
// & Operational Store (Non-Sensitive Data Only: Orders, Profiles, Overrides)
// ─────────────────────────────────────────────────────────────────────────────
const AUTH_SESSION_STORAGE_KEY = 'peakgear-auth-session-v1'
const OPS_STORE_STORAGE_KEY = 'peakgear-ops-store-v1'
const VN_PHONE_REGEX = /^(0|\+84)(3|5|7|8|9)[0-9]{8}$/

interface InternalAccountRecord {
  id: string
  email: string
  fullName: string
  phone?: string
  role: UserRole
  createdAt: string
  defaultAddress?: SafeUserSession['defaultAddress']
}

interface OpsStoreState {
  accounts: InternalAccountRecord[]
  orders: Order[]
  productOverrides: Record<string, AdminProductUpdatePayload>
  bundleOverrides: Record<string, AdminBundleUpdatePayload>
  settings: SiteOperationalSettings
  finderStarts: number
  finderCompletions: number
}

// Strict In-Memory Password Store: NEVER written to localStorage, sessionStorage, cookies, or logs
const CREDENTIAL_VAULT = new Map<string, string>([
  ['khachhang@peakgear.vn', 'PeakGear@2026'],
  ['minhtuan.trek@gmail.com', 'MinhTuan@2026'],
  ['admin@peakgear.vn', 'Admin@2026'],
])

const ACTIVE_SESSIONS = new Map<string, SafeUserSession>()

function buildDefaultAccounts(): InternalAccountRecord[] {
  return [
    {
      id: 'cust-demo-01',
      email: 'khachhang@peakgear.vn',
      fullName: 'Nguyễn Minh Khang',
      phone: '0909123456',
      role: 'customer',
      createdAt: '2026-10-12T08:30:00.000Z',
      defaultAddress: {
        province: 'Thành phố Hồ Chí Minh',
        district: 'Thành phố Thủ Đức',
        ward: 'Phường Linh Trung',
        address: 'Khu phố 6, Đường Hàn Thuyên',
      },
    },
    {
      id: 'cust-demo-02',
      email: 'minhtuan.trek@gmail.com',
      fullName: 'Trần Minh Tuấn',
      phone: '0918456789',
      role: 'customer',
      createdAt: '2026-11-04T14:15:00.000Z',
      defaultAddress: {
        province: 'Thành phố Hà Nội',
        district: 'Quận Cầu Giấy',
        ward: 'Phường Dịch Vọng',
        address: '128 Trần Thái Tông',
      },
    },
    {
      id: 'admin-01',
      email: 'admin@peakgear.vn',
      fullName: 'Lê Hoàng Quản Trị',
      phone: '0988000111',
      role: 'admin',
      createdAt: '2026-09-01T00:00:00.000Z',
    },
  ]
}

function buildDefaultOrders(): Order[] {
  const b2 = PRESET_BUNDLES.find((b) => b.id === 'bundle-weekend-trek') || PRESET_BUNDLES[0]
  const packItem = allProducts.find((p) => p.id === 'dec-8529024') || allProducts[0]
  const lampItem = allProducts.find((p) => p.id === 'dec-8505682') || allProducts[1]
  const tentItem = allProducts.find((p) => p.id === 'dec-8553542') || allProducts[2]
  const sleepItem = allProducts.find((p) => p.id === 'dec-8799899') || allProducts[3]

  const b2Orig = b2.originalPrice
  const b2Discount = b2.savings
  const b2Total = b2.price

  return [
    {
      id: 'PG-2026-8412',
      createdAt: '2026-12-04T10:15:00.000Z',
      status: 'pending',
      customer: {
        customerId: 'cust-demo-01',
        email: 'khachhang@peakgear.vn',
        first_name: 'Nguyễn Minh Khang',
        phone: '0909123456',
      },
      shipping_address: {
        first_name: 'Nguyễn Minh Khang',
        address_1: 'Khu phố 6, Đường Hàn Thuyên, Phường Linh Trung',
        city: 'Thành phố Hồ Chí Minh',
        province: 'Thành phố Thủ Đức',
        postal_code: '70000',
        country_code: 'vn',
        phone: '0909123456',
      },
      items: [
        {
          productId: packItem.id,
          sku: packItem.sku,
          title: packItem.name,
          quantity: 1,
          unit_price: packItem.price,
          thumbnail: packItem.thumbnail || packItem.images[0],
        },
        {
          productId: lampItem.id,
          sku: lampItem.sku,
          title: lampItem.name,
          quantity: 1,
          unit_price: lampItem.price,
          thumbnail: lampItem.thumbnail || lampItem.images[0],
        },
      ],
      shipping_method: { name: 'Giao tiêu chuẩn (2–4 ngày)', price: 35000 },
      payment_method: 'cod',
      payment_status: 'awaiting_payment',
      subtotal: packItem.price + lampItem.price,
      discount_total: 0,
      shipping_total: packItem.price + lampItem.price >= 500000 ? 0 : 35000,
      vat_total: Math.round(((packItem.price + lampItem.price) * 0.08) / 1.08),
      total:
        packItem.price +
        lampItem.price +
        (packItem.price + lampItem.price >= 500000 ? 0 : 35000),
      note: 'Giao giờ hành chính, gọi trước 15 phút',
    },
    {
      id: 'PG-2026-8390',
      createdAt: '2026-12-02T14:40:00.000Z',
      status: 'shipping',
      customer: {
        customerId: 'cust-demo-01',
        email: 'khachhang@peakgear.vn',
        first_name: 'Nguyễn Minh Khang',
        phone: '0909123456',
      },
      shipping_address: {
        first_name: 'Nguyễn Minh Khang',
        address_1: 'Khu phố 6, Đường Hàn Thuyên, Phường Linh Trung',
        city: 'Thành phố Hồ Chí Minh',
        province: 'Thành phố Thủ Đức',
        postal_code: '70000',
        country_code: 'vn',
        phone: '0909123456',
      },
      items: b2.components.map((c) => ({
        productId: c.productId,
        sku: `BUNDLE-${b2.id}-${c.productId}`,
        title: c.title || c.name,
        quantity: c.quantity,
        unit_price: c.originalPrice || c.price,
        thumbnail: c.thumbnail || c.image,
        bundleId: b2.id,
        bundleTitle: b2.title,
        bundleDiscountRate: b2.discountPercent ?? 20,
      })),
      shipping_method: { name: 'Giao tiêu chuẩn (2–4 ngày)', price: 0 },
      payment_method: 'bank_transfer',
      payment_status: 'captured',
      subtotal: b2Orig,
      discount_total: b2Discount,
      shipping_total: 0,
      vat_total: Math.round((b2Total * 0.08) / 1.08),
      total: b2Total,
    },
    {
      id: 'PG-2026-8350',
      createdAt: '2026-12-01T09:20:00.000Z',
      status: 'confirmed',
      customer: {
        customerId: 'cust-demo-02',
        email: 'minhtuan.trek@gmail.com',
        first_name: 'Trần Minh Tuấn',
        phone: '0918456789',
      },
      shipping_address: {
        first_name: 'Trần Minh Tuấn',
        address_1: '128 Trần Thái Tông, Phường Dịch Vọng',
        city: 'Thành phố Hà Nội',
        province: 'Quận Cầu Giấy',
        postal_code: '10000',
        country_code: 'vn',
        phone: '0918456789',
      },
      items: [
        {
          productId: tentItem.id,
          sku: tentItem.sku,
          title: tentItem.name,
          quantity: 1,
          unit_price: tentItem.price,
          thumbnail: tentItem.thumbnail || tentItem.images[0],
        },
      ],
      shipping_method: { name: 'Giao nhanh 24h', price: 55000 },
      payment_method: 'ewallet',
      payment_status: 'captured',
      subtotal: tentItem.price,
      discount_total: 0,
      shipping_total: 55000,
      vat_total: Math.round((tentItem.price * 0.08) / 1.08),
      total: tentItem.price + 55000,
    },
    {
      id: 'PG-2026-8105',
      createdAt: '2026-11-26T16:05:00.000Z',
      status: 'completed',
      customer: {
        customerId: 'cust-demo-01',
        email: 'khachhang@peakgear.vn',
        first_name: 'Nguyễn Minh Khang',
        phone: '0909123456',
      },
      shipping_address: {
        first_name: 'Nguyễn Minh Khang',
        address_1: 'Khu phố 6, Đường Hàn Thuyên, Phường Linh Trung',
        city: 'Thành phố Hồ Chí Minh',
        province: 'Thành phố Thủ Đức',
        postal_code: '70000',
        country_code: 'vn',
        phone: '0909123456',
      },
      items: [
        {
          productId: sleepItem.id,
          sku: sleepItem.sku,
          title: sleepItem.name,
          quantity: 1,
          unit_price: sleepItem.price,
          thumbnail: sleepItem.thumbnail || sleepItem.images[0],
        },
      ],
      shipping_method: { name: 'Giao tiêu chuẩn (2–4 ngày)', price: 0 },
      payment_method: 'bank_transfer',
      payment_status: 'captured',
      subtotal: sleepItem.price,
      discount_total: 0,
      shipping_total: 0,
      vat_total: Math.round((sleepItem.price * 0.08) / 1.08),
      total: sleepItem.price,
      vatInvoice: {
        companyName: 'Công ty Cổ phần Dịch vụ Du lịch Dã ngoại Việt',
        taxId: '0316891234',
        email: 'ketoan@dangoaiviet.vn',
      },
    },
  ]
}

function buildDefaultSettings(): SiteOperationalSettings {
  return {
    companyName: SITE_LEGAL.companyName,
    taxId: SITE_LEGAL.taxId,
    headquartersAddress: SITE_LEGAL.headquartersAddress,
    hotline: SITE_LEGAL.hotline,
    email: SITE_LEGAL.email,
    operatingHours: SITE_LEGAL.operatingHours,
    freeShippingThreshold: SITE_LEGAL.freeShippingThreshold,
    flatShippingFee: SITE_LEGAL.flatShippingFee,
    expressShippingFee: 55000,
    vatRate: SITE_LEGAL.vatRate,
  }
}

let inMemoryOpsState: OpsStoreState | null = null

function getOpsState(): OpsStoreState {
  if (!inMemoryOpsState) {
    inMemoryOpsState = {
      accounts: buildDefaultAccounts(),
      orders: buildDefaultOrders(),
      productOverrides: {},
      bundleOverrides: {},
      settings: buildDefaultSettings(),
      finderStarts: 128,
      finderCompletions: 109,
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(OPS_STORE_STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<OpsStoreState>
        // Merge safely, stripping any stray password properties defensively
        const safeAccounts = Array.isArray(parsed.accounts)
          ? parsed.accounts.map((acc) => ({
            id: acc.id,
            email: acc.email,
            fullName: acc.fullName,
            phone: acc.phone,
            role: acc.role,
            createdAt: acc.createdAt,
            defaultAddress: acc.defaultAddress,
          }))
          : inMemoryOpsState.accounts
        inMemoryOpsState = {
          accounts: safeAccounts.length > 0 ? safeAccounts : inMemoryOpsState.accounts,
          orders: Array.isArray(parsed.orders) && parsed.orders.length > 0 ? parsed.orders : inMemoryOpsState.orders,
          productOverrides: parsed.productOverrides || {},
          bundleOverrides: parsed.bundleOverrides || {},
          settings: { ...buildDefaultSettings(), ...(parsed.settings || {}) },
          finderStarts: typeof parsed.finderStarts === 'number' ? parsed.finderStarts : inMemoryOpsState.finderStarts,
          finderCompletions:
            typeof parsed.finderCompletions === 'number'
              ? parsed.finderCompletions
              : inMemoryOpsState.finderCompletions,
        }
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }

  return inMemoryOpsState
}

function saveOpsState(next: OpsStoreState): void {
  // Never persist passwords — double-sanitize accounts before persisting
  const sanitized: OpsStoreState = {
    ...next,
    accounts: next.accounts.map((a) => ({
      id: a.id,
      email: a.email,
      fullName: a.fullName,
      phone: a.phone,
      role: a.role,
      createdAt: a.createdAt,
      defaultAddress: a.defaultAddress,
    })),
  }
  inMemoryOpsState = sanitized

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(OPS_STORE_STORAGE_KEY, JSON.stringify(sanitized))
    } catch {
      // Ignore quota errors
    }
  }
}

function sanitizeUserToSession(account: InternalAccountRecord, sessionToken: string): SafeUserSession {
  return {
    id: account.id,
    email: account.email,
    fullName: account.fullName,
    phone: account.phone,
    role: account.role,
    createdAt: account.createdAt,
    sessionToken,
    ...(account.defaultAddress ? { defaultAddress: { ...account.defaultAddress } } : {}),
  }
}

function persistSafeSession(session: SafeUserSession | null): void {
  if (typeof window === 'undefined') return
  try {
    if (!session) {
      window.sessionStorage.removeItem(AUTH_SESSION_STORAGE_KEY)
      window.localStorage.removeItem(AUTH_SESSION_STORAGE_KEY)
      return
    }
    // Strictly persist ONLY safe fields (zero password fields)
    const safePayload: SafeUserSession = {
      id: session.id,
      email: session.email,
      fullName: session.fullName,
      phone: session.phone,
      role: session.role,
      createdAt: session.createdAt,
      sessionToken: session.sessionToken,
      ...(session.defaultAddress ? { defaultAddress: session.defaultAddress } : {}),
    }
    const serialized = JSON.stringify(safePayload)
    window.sessionStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized)
    window.localStorage.setItem(AUTH_SESSION_STORAGE_KEY, serialized)
  } catch {
    // Ignore storage access errors
  }
}

function readPersistedSafeSession(): SafeUserSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw =
      window.sessionStorage.getItem(AUTH_SESSION_STORAGE_KEY) ||
      window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as SafeUserSession
    if (!parsed?.id || !parsed?.email || !parsed?.role || !parsed?.sessionToken) return null
    ACTIVE_SESSIONS.set(parsed.sessionToken, parsed)
    return parsed
  } catch {
    return null
  }
}

function requireAdminSession(actorSession?: SafeUserSession | null): SafeUserSession {
  const resolved = actorSession !== undefined ? actorSession : readPersistedSafeSession()
  if (!resolved || !resolved.sessionToken || resolved.role !== 'admin') {
    throw new Error('FORBIDDEN: Chỉ quản trị viên mới có quyền thực hiện thao tác này.')
  }
  const state = getOpsState()
  const account = state.accounts.find(
    (a) => a.id === resolved.id && a.email.toLowerCase() === resolved.email.toLowerCase() && a.role === 'admin'
  )
  if (!account) {
    throw new Error('FORBIDDEN: Phiên quản trị không hợp lệ hoặc không đủ quyền.')
  }
  return resolved
}

function validateStrongPassword(password: string): string | null {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Mật khẩu phải có tối thiểu 8 ký tự.'
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Mật khẩu cần bao gồm cả chữ cái và chữ số.'
  }
  return null
}

function getEffectiveProduct(base: Product): Product {
  const state = getOpsState()
  const ov = state.productOverrides[base.id]
  if (!ov) return base
  const price = ov.price !== undefined ? Math.max(0, Math.round(ov.price)) : base.price
  const stock = ov.stock !== undefined ? Math.max(0, Math.floor(ov.stock)) : base.stock
  const stockStatus: Product['stockStatus'] =
    stock <= 0 ? 'outofstock' : stock < 10 ? 'lowstock' : 'instock'
  const variants = base.variants?.map((v) => ({
    ...v,
    price: ov.price !== undefined ? price : v.price,
    stock: ov.stock !== undefined ? (stock <= 0 ? 0 : stock) : v.stock,
  }))
  return {
    ...base,
    price,
    stock,
    stockStatus,
    availability: stock <= 0 ? 'OutOfStock' : 'InStock',
    variants,
    isHidden: ov.isHidden !== undefined ? ov.isHidden : base.isHidden,
  }
}

function getEffectiveCatalog(): Product[] {
  return allProducts.map(getEffectiveProduct)
}

function getEffectiveBundle(base: Bundle): Bundle {
  const state = getOpsState()
  const ov = state.bundleOverrides[base.id]
  const effectiveComponents = base.components.map((comp) => {
    const prod = allProducts.find((p) => p.id === comp.productId)
    if (!prod) return comp
    const effProd = getEffectiveProduct(prod)
    return {
      ...comp,
      price: effProd.price,
      originalPrice: effProd.price,
    }
  })

  const orig = effectiveComponents.reduce((acc, c) => acc + (c.originalPrice ?? c.price) * c.quantity, 0)
  const rate =
    ov?.discountPercent !== undefined
      ? Math.max(0, Math.min(50, ov.discountPercent))
      : base.discountPercent ?? base.discountPercentage
  const finalPrice = Math.round(orig * (1 - rate / 100))
  const savings = orig - finalPrice
  const stockAvailable = effectiveComponents.every((c) => {
    const prod = allProducts.find((p) => p.id === c.productId)
    if (!prod) return true
    const eff = getEffectiveProduct(prod)
    return eff.stock > 0 && eff.stockStatus !== 'outofstock' && !eff.isHidden
  })
  const isAvailable = ov?.isAvailable !== undefined ? ov.isAvailable && stockAvailable : stockAvailable

  return {
    ...base,
    price: finalPrice,
    bundlePrice: finalPrice,
    originalPrice: orig,
    savings,
    savingsAmount: savings,
    discountPercentage: rate,
    discountPercent: rate,
    tierDiscountRate: rate,
    isCustomizable: ov?.isCustomizable !== undefined ? ov.isCustomizable : base.isCustomizable,
    isAvailable,
    components: effectiveComponents,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Smart Gear-Finder v2 Questions (Q01–Q10 Attribute-Based Spec Filter Schema)
// Driven by docs/gear-finder/PeakGear_Quiz_Loc_Theo_Thuoc_Tinh.pdf
// ─────────────────────────────────────────────────────────────────────────────
const GEAR_GROUP_LABELS: Record<string, string> = {
  backpack: 'Balo và ba lô nhỏ',
  footwear: 'Giày và sandal',
  clothing: 'Quần áo và áo mưa',
  wearable_accessory: 'Mũ, kính, găng, khăn và tất',
  tent: 'Lều',
  sleeping_bag: 'Túi ngủ',
  pole: 'Gậy leo núi',
  lighting: 'Đèn đội đầu và đèn pin',
  hydration: 'Bình nước và giữ nhiệt',
  accessory: 'Túi trùm, túi phụ và đồ dùng khác',
  any: 'Tất cả các nhóm',
}

const FINDER_QUESTIONS: FinderQuestion[] = [
  {
    id: 'gear_groups',
    step: 1,
    eyebrow: 'BƯỚC 01 — NHÓM TRANG BỊ',
    title: 'Bạn muốn tìm những loại trang bị nào?',
    description: 'Chọn một hoặc nhiều nhóm trang bị bạn cần tìm. Chọn “Xem tất cả các nhóm” để mở toàn bộ danh mục và tùy chọn thêm theo từng nhóm.',
    technicalNote: 'Khi chọn nhiều nhóm, kết quả sẽ giữ lại sản phẩm thuộc một trong các nhóm bạn đã chọn. “Xem tất cả các nhóm” là lựa chọn độc lập.',
    type: 'multi_select',
    required: true,
    defaultValue: [],
    options: [
      { value: 'backpack', label: 'Balo và ba lô nhỏ', description: 'Balo leo núi, dã ngoại và balo gấp gọn các dung tích.', tag: 'Nhóm chính' },
      { value: 'footwear', label: 'Giày và sandal', description: 'Giày hiking, trekking, đi tuyết và sandal dã ngoại.', tag: 'Nhóm chính' },
      { value: 'clothing', label: 'Quần áo và áo mưa', description: 'Áo khoác, áo nỉ, quần leo núi và áo mưa dã ngoại.', tag: 'Nhóm chính' },
      { value: 'wearable_accessory', label: 'Mũ, kính, găng, khăn và tất', description: 'Phụ kiện mặc giữ ấm, chống nắng và bảo hộ.', tag: 'Phụ kiện mặc' },
      { value: 'tent', label: 'Lều', description: 'Lều cắm trại và trekking từ 1 đến 3 người.', tag: 'Trú ẩn' },
      { value: 'sleeping_bag', label: 'Túi ngủ', description: 'Túi ngủ theo ngưỡng nhiệt độ Comfort.', tag: 'Giấc ngủ' },
      { value: 'pole', label: 'Gậy leo núi', description: 'Gậy trekking trợ lực địa hình dốc.', tag: 'Hỗ trợ di chuyển' },
      { value: 'lighting', label: 'Đèn đội đầu và đèn pin', description: 'Đèn chiếu sáng dã ngoại và cắm trại.', tag: 'Chiếu sáng' },
      { value: 'hydration', label: 'Bình nước và giữ nhiệt', description: 'Bình nước thể thao và cốc/bình giữ nhiệt.', tag: 'Bù nước' },
      { value: 'accessory', label: 'Túi trùm, túi phụ và đồ dùng khác', description: 'Áo trùm balo, túi khô, phụ kiện bổ trợ.', tag: 'Phụ kiện' },
      { value: 'any', label: 'Xem tất cả các nhóm', description: 'Không giới hạn nhóm trang bị (hiển thị đầy đủ các tùy chọn chi tiết theo từng nhóm).', tag: 'Chọn độc lập', exclusive: true },
    ],
  },
  {
    id: 'activity',
    step: 2,
    eyebrow: 'BƯỚC 02 — HOẠT ĐỘNG SỬ DỤNG',
    title: 'Bạn dùng trang bị cho hoạt động gì?',
    description: 'Lọc theo mục đích hoạt động thực tế được nhà sản xuất khuyến nghị cho từng sản phẩm.',
    technicalNote: 'Lựa chọn “Leo núi dã ngoại trên tuyết” mô tả bối cảnh sử dụng; nếu cần chống thấm tuyệt đối, bạn có thể chọn thêm ở bước mức chống nước tiếp theo.',
    type: 'single_select',
    required: true,
    defaultValue: 'any',
    options: [
      { value: 'hiking', label: 'Hiking, leo núi dã ngoại', description: 'Đi bộ đường mòn, leo núi trong ngày hoặc dã ngoại nhẹ.' },
      { value: 'trekking', label: 'Trekking, đi bộ leo núi việt dã', description: 'Cung đường dài nhiều địa hình, mang tải qua đêm.' },
      { value: 'snow_hiking', label: 'Leo núi dã ngoại trên tuyết', description: 'Môi trường lạnh giá, địa hình tuyết hoặc băng.' },
      { value: 'camping', label: 'Cắm trại', description: 'Hạ trại qua đêm, sinh hoạt ngoài trời và basecamp.' },
      { value: 'any', label: 'Mọi hoạt động', description: 'Bỏ qua điều kiện lọc theo loại hoạt động.' },
    ],
  },
  {
    id: 'weather',
    step: 3,
    eyebrow: 'BƯỚC 03 — ĐIỀU KIỆN THỜI TIẾT',
    title: 'Bạn dự kiến gặp thời tiết nào?',
    description: 'Đối chiếu nhãn thời tiết và khả năng chịu mưa ghi sẵn trên thông số sản phẩm.',
    technicalNote: 'Đáp án “Trời mưa” kiểm tra cả nhãn thời tiết mưa lẫn cấp độ chống mưa ghi sẵn trên thông số kỹ thuật.',
    type: 'single_select',
    required: true,
    defaultValue: 'any',
    options: [
      { value: 'dry_fair', label: 'Khô hoặc thời tiết tốt', description: 'Thời tiết khô ráo, nắng nhẹ hoặc ổn định.' },
      { value: 'cool_mild', label: 'Mát hoặc ôn hòa', description: 'Thời tiết dịu mát, chênh lệch nhiệt độ vừa phải.' },
      { value: 'cold', label: 'Trời lạnh', description: 'Nhiệt độ thấp, vùng núi cao hoặc mùa đông.' },
      { value: 'rain', label: 'Trời mưa', description: 'Điều kiện ẩm ướt, có mưa vừa đến mưa lớn.' },
      { value: 'windy', label: 'Có gió', description: 'Khu vực trống trải, gió mạnh trên đỉnh hoặc sống núi.' },
      { value: 'any', label: 'Chưa rõ hoặc không yêu cầu', description: 'Bỏ qua điều kiện lọc theo thời tiết.' },
    ],
  },
  {
    id: 'water_need',
    step: 4,
    eyebrow: 'BƯỚC 04 — CHỐNG THẤM & KHÁNG NƯỚC',
    title: 'Bạn cần mức chống nước nào?',
    description: 'Phân tách rõ giữa chống thấm hoàn toàn, chỉ kháng nước bề mặt và không chống thấm.',
    technicalNote: '“Chống thấm nước” ngăn nước thấm xuyên qua bề mặt, còn “Chỉ kháng nước” giúp trượt nước mưa phùn nhẹ. Đèn pin chuẩn IPX4 được tách riêng theo tiêu chuẩn kháng nước điện tử.',
    type: 'single_select',
    required: true,
    defaultValue: 'any',
    options: [
      { value: 'waterproof', label: 'Có ghi chống thấm nước', description: 'Sản phẩm đạt chuẩn chống thấm nước hoàn toàn.' },
      { value: 'resistant_only', label: 'Chỉ kháng nước', description: 'Trượt nước nhẹ / kháng nước bề mặt (không gắn nhãn chống thấm hoàn toàn).' },
      { value: 'not_waterproof', label: 'Có ghi không chống thấm', description: 'Ưu tiên thoáng khí, không trang bị lớp màng chống thấm.' },
      { value: 'any', label: 'Không yêu cầu', description: 'Bỏ qua điều kiện chống thấm nước.' },
    ],
  },
  {
    id: 'max_item_weight',
    step: 5,
    eyebrow: 'BƯỚC 05 — TRỌNG LƯỢNG TỐI ĐA MỖI MÓN',
    title: 'Bạn muốn mỗi món nặng tối đa bao nhiêu?',
    description: 'Áp dụng ngưỡng trần cho từng món trang bị có thông số trọng lượng chuẩn hóa.',
    technicalNote: 'Ngưỡng này tính cho từng sản phẩm đơn lẻ. Với sản phẩm ghi trọng lượng dạng khoảng (ví dụ 170–200 g), hệ thống lấy mức cận trên để đối chiếu an toàn.',
    type: 'single_select',
    required: true,
    defaultValue: 'any',
    options: [
      { value: 'max_250', label: 'Tối đa 250 g', description: 'Siêu nhẹ, dưới hoặc bằng 250 g mỗi món.' },
      { value: 'max_500', label: 'Tối đa 500 g', description: 'Gọn nhẹ, dưới hoặc bằng 500 g mỗi món.' },
      { value: 'max_1000', label: 'Tối đa 1 kg', description: 'Dưới hoặc bằng 1.000 g mỗi món.' },
      { value: 'max_2000', label: 'Tối đa 2 kg', description: 'Dưới hoặc bằng 2.000 g mỗi món.' },
      { value: 'any', label: 'Không yêu cầu', description: 'Bỏ qua giới hạn trọng lượng mỗi món.' },
    ],
  },
  {
    id: 'capacity',
    step: 6,
    eyebrow: 'BƯỚC 06 — DUNG TÍCH',
    title: 'Bạn cần dung tích bao nhiêu?',
    description: 'Áp dụng riêng cho nhóm Balo hoặc Bình nước/giữ nhiệt. Các nhóm trang bị khác không bị giới hạn bởi bước này.',
    technicalNote: 'Điều kiện dung tích được tách riêng cho Balo và Bình nước. Túi trùm balo sử dụng dải dung tích tương thích riêng nên không bị lọc nhầm.',
    type: 'single_select',
    required: false,
    dependsOn: {
      questionId: 'gear_groups',
      value: ['backpack', 'hydration', 'any'],
      operator: 'includesAny',
    },
    groups: [
      {
        id: 'capacity_backpack',
        title: 'Dung tích Balo',
        subtitle: 'Áp dụng riêng cho các mẫu Balo và ba lô nhỏ.',
        dependsOn: {
          questionId: 'gear_groups',
          value: ['backpack', 'any'],
          operator: 'includesAny',
        },
        options: [
          { value: 'b_up_to_10', label: 'Balo từ 10 L trở xuống', description: 'Dung tích ≤ 10 L cho di chuyển ngắn.' },
          { value: 'b_10_20', label: 'Balo trên 10 đến 20 L', description: 'Dung tích > 10 L và ≤ 20 L.' },
          { value: 'b_21_30', label: 'Balo 21-30 L', description: 'Dung tích từ 21 L đến 30 L.' },
          { value: 'b_31_40', label: 'Balo 31-40 L', description: 'Dung tích từ 31 L đến 40 L.' },
          { value: 'b_exact_20', label: 'Balo đúng 20 L', description: 'Dung tích chính xác 20 L.' },
          { value: 'b_any', label: 'Balo, dung tích nào cũng được', description: 'Bỏ qua điều kiện dung tích của balo.' },
        ],
      },
      {
        id: 'capacity_hydration',
        title: 'Dung tích Bình nước & cốc',
        subtitle: 'Áp dụng riêng cho Bình nước và cốc giữ nhiệt.',
        dependsOn: {
          questionId: 'gear_groups',
          value: ['hydration', 'any'],
          operator: 'includesAny',
        },
        options: [
          { value: 'h_under_05', label: 'Bình/cốc dưới 0,5 L', description: 'Dung tích < 0.5 L.' },
          { value: 'h_05_1', label: 'Bình từ 0,5 đến dưới 1 L', description: 'Dung tích từ 0.5 L đến dưới 1 L.' },
          { value: 'h_1_plus', label: 'Bình từ 1 L', description: 'Dung tích ≥ 1 L.' },
          { value: 'h_any', label: 'Bình/cốc, dung tích nào cũng được', description: 'Bỏ qua điều kiện dung tích của bình/cốc.' },
        ],
      },
    ],
  },
  {
    id: 'tent_occupancy',
    step: 7,
    eyebrow: 'BƯỚC 07 — SỨC CHỨA LỀU',
    title: 'Có bao nhiêu người ngủ chung một lều?',
    description: 'Chỉ áp dụng cho nhóm Lều; các nhóm trang bị khác vẫn được giữ lại đầy đủ.',
    technicalNote: 'Danh mục lều hiện có sức chứa từ 1 đến tối đa 3 người một lều. Nếu đoàn từ 4 người trở lên, bạn có thể cân nhắc chia thành 2 lều.',
    type: 'single_select',
    required: false,
    defaultValue: 'any',
    dependsOn: {
      questionId: 'gear_groups',
      value: ['tent', 'any'],
      operator: 'includesAny',
    },
    options: [
      { value: 'people_1', label: '1 người', description: 'Lều sức chứa từ 1 người trở lên.' },
      { value: 'people_2', label: '2 người', description: 'Lều sức chứa từ 2 người trở lên.' },
      { value: 'people_3', label: '3 người', description: 'Lều sức chứa từ 3 người trở lên.' },
      { value: 'people_4', label: '4 người trở lên', description: 'Lều sức chứa từ 4 người trở lên.' },
      { value: 'any', label: 'Chưa biết số người', description: 'Bỏ qua điều kiện sức chứa lều.' },
    ],
  },
  {
    id: 'night_temperature',
    step: 8,
    eyebrow: 'BƯỚC 08 — NHIỆT ĐỘ LÚC NGỦ',
    title: 'Nhiệt độ thấp nhất lúc ngủ dự kiến khoảng bao nhiêu?',
    description: 'Chỉ áp dụng cho nhóm Túi ngủ, đối chiếu theo ngưỡng nhiệt độ thoải mái (Comfort °C).',
    technicalNote: 'Nhiệt độ Comfort là mức nhiệt độ ban đêm giúp người dùng ngủ thoải mái không bị lạnh. Danh mục túi ngủ hiện tại có ngưỡng Comfort từ 5°C đến 20°C.',
    type: 'single_select',
    required: false,
    defaultValue: 'any',
    dependsOn: {
      questionId: 'gear_groups',
      value: ['sleeping_bag', 'any'],
      operator: 'includesAny',
    },
    options: [
      { value: 'comfort_20', label: 'Từ 20°C trở lên', description: 'Túi ngủ có ngưỡng Comfort ≤ 20°C.' },
      { value: 'comfort_10', label: '10 đến dưới 20°C', description: 'Túi ngủ có ngưỡng Comfort ≤ 10°C.' },
      { value: 'comfort_5', label: '5 đến dưới 10°C', description: 'Túi ngủ có ngưỡng Comfort ≤ 5°C.' },
      { value: 'below_5', label: 'Dưới 5°C', description: 'Túi ngủ có ngưỡng Comfort < 5°C.' },
      { value: 'any', label: 'Chưa rõ nhiệt độ', description: 'Bỏ qua điều kiện nhiệt độ túi ngủ.' },
    ],
  },
  {
    id: 'audience',
    step: 9,
    eyebrow: 'BƯỚC 09 — ĐỐI TƯỢNG SỬ DỤNG',
    title: 'Bạn đang chọn trang bị cho ai?',
    description: 'Áp dụng cho Balo, Giày dép, Quần áo và Phụ kiện mặc. Các nhóm dùng chung như lều, gậy, đèn, bình nước vẫn được giữ.',
    technicalNote: 'Các nhóm dùng chung (lều, túi ngủ, gậy leo núi, đèn, bình nước và phụ kiện) không bị giới hạn bởi lựa chọn đối tượng này.',
    type: 'single_select',
    required: false,
    defaultValue: 'any',
    dependsOn: {
      questionId: 'gear_groups',
      value: ['backpack', 'footwear', 'clothing', 'wearable_accessory', 'any'],
      operator: 'includesAny',
    },
    options: [
      { value: 'male', label: 'Theo nhãn nam', description: 'Sản phẩm có thiết kế / phom dáng cho nam.' },
      { value: 'female', label: 'Theo nhãn nữ', description: 'Sản phẩm có thiết kế / phom dáng cho nữ.' },
      { value: 'adult', label: 'Người lớn, mọi form', description: 'Sản phẩm dành cho người lớn (nam, nữ hoặc unisex).' },
      { value: 'child', label: 'Trẻ em', description: 'Sản phẩm thiết kế riêng cho trẻ em.' },
      { value: 'any', label: 'Xem mọi đối tượng', description: 'Bỏ qua điều kiện đối tượng sử dụng.' },
    ],
  },
  {
    id: 'max_item_price',
    step: 10,
    eyebrow: 'BƯỚC 10 — NGÂN SÁCH TỐI ĐA MỖI MÓN',
    title: 'Bạn muốn chi tối đa bao nhiêu cho mỗi món?',
    description: 'Lọc theo giá bán niêm yết VNĐ trên từng sản phẩm.',
    technicalNote: 'Ngân sách áp dụng cho giá từng sản phẩm đơn lẻ (VNĐ). Tổng giá các bộ combo đồng bộ sẽ được hiển thị tách biệt.',
    type: 'single_select',
    required: true,
    defaultValue: 'any',
    options: [
      { value: 'price_250000', label: 'Tối đa 250.000 đ', description: 'Sản phẩm có giá ≤ 250.000 đ.' },
      { value: 'price_500000', label: 'Tối đa 500.000 đ', description: 'Sản phẩm có giá ≤ 500.000 đ.' },
      { value: 'price_1000000', label: 'Tối đa 1.000.000 đ', description: 'Sản phẩm có giá ≤ 1.000.000 đ.' },
      { value: 'price_1500000', label: 'Tối đa 1.500.000 đ', description: 'Sản phẩm có giá ≤ 1.500.000 đ.' },
      { value: 'any', label: 'Chưa đặt trần', description: 'Bỏ qua giới hạn giá mỗi món.' },
    ],
  },
]

interface NormalizedFinderAnswers {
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

const AUDIENCE_SCOPED_GROUPS = new Set<string>([
  'backpack',
  'footwear',
  'clothing',
  'wearable_accessory',
])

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

function normalizeFinderAnswers(raw: Record<string, unknown>): NormalizedFinderAnswers {
  const rawGroups = raw.gear_groups
  let gear_groups: string[] = []
  if (Array.isArray(rawGroups)) {
    gear_groups = rawGroups.map(String).filter(Boolean)
  } else if (typeof rawGroups === 'string' && rawGroups.trim()) {
    gear_groups = [rawGroups.trim()]
  }

  const nestedCapacity = (raw.capacity && typeof raw.capacity === 'object' ? raw.capacity : {}) as Record<string, unknown>

  return {
    gear_groups,
    activity: typeof raw.activity === 'string' && raw.activity ? raw.activity : 'any',
    weather: typeof raw.weather === 'string' && raw.weather ? raw.weather : 'any',
    water_need: typeof raw.water_need === 'string' && raw.water_need ? raw.water_need : 'any',
    max_item_weight: typeof raw.max_item_weight === 'string' && raw.max_item_weight ? raw.max_item_weight : 'any',
    capacity_backpack:
      (typeof raw.capacity_backpack === 'string' && raw.capacity_backpack) ||
      (typeof nestedCapacity.backpack === 'string' && nestedCapacity.backpack) ||
      'b_any',
    capacity_hydration:
      (typeof raw.capacity_hydration === 'string' && raw.capacity_hydration) ||
      (typeof nestedCapacity.hydration === 'string' && nestedCapacity.hydration) ||
      'h_any',
    tent_occupancy: typeof raw.tent_occupancy === 'string' && raw.tent_occupancy ? raw.tent_occupancy : 'any',
    night_temperature: typeof raw.night_temperature === 'string' && raw.night_temperature ? raw.night_temperature : 'any',
    audience: typeof raw.audience === 'string' && raw.audience ? raw.audience : 'any',
    max_item_price: typeof raw.max_item_price === 'string' && raw.max_item_price ? raw.max_item_price : 'any',
  }
}

function hasAnyOrGroup(groups: string[], targetGroups: string[]): boolean {
  if (groups.length === 0 || groups.includes('any')) return true
  return groups.some((g) => targetGroups.includes(g))
}

function matchesFinderFilters(product: Product, ans: NormalizedFinderAnswers): boolean {
  if (!product.hasSpecFilters || !product.spec_filters) return false
  const sf = product.spec_filters

  // Q01: gear_groups
  if (ans.gear_groups.length > 0 && !ans.gear_groups.includes('any')) {
    if (!ans.gear_groups.includes(sf.group)) return false
  }

  // Q02: activity
  if (ans.activity !== 'any') {
    if (!Array.isArray(sf.activity_tags) || !sf.activity_tags.includes(ans.activity)) return false
  }

  // Q03: weather
  if (ans.weather !== 'any') {
    const wTags = sf.weather_tags || []
    if (ans.weather === 'dry_fair') {
      if (!wTags.includes('dry') && !wTags.includes('fair')) return false
    } else if (ans.weather === 'cool_mild') {
      if (!wTags.includes('cool') && !wTags.includes('mild')) return false
    } else if (ans.weather === 'cold') {
      if (!wTags.includes('cold')) return false
    } else if (ans.weather === 'rain') {
      const hasRainLevel = Array.isArray(sf.rain_levels) && sf.rain_levels.length >= 1
      if (!wTags.includes('rainy') && !hasRainLevel) return false
    } else if (ans.weather === 'windy') {
      if (!wTags.includes('windy')) return false
    }
  }

  // Q04: water_need
  if (ans.water_need !== 'any') {
    const wp = sf.water_protection || []
    if (ans.water_need === 'waterproof') {
      if (!wp.includes('waterproof')) return false
    } else if (ans.water_need === 'resistant_only') {
      if (!wp.includes('water_resistant') || wp.includes('waterproof')) return false
    } else if (ans.water_need === 'not_waterproof') {
      if (!wp.includes('not_waterproof') || wp.includes('waterproof')) return false
    }
  }

  // Q05: max_item_weight
  if (ans.max_item_weight !== 'any') {
    const maxG = WEIGHT_LIMITS[ans.max_item_weight]
    if (maxG !== undefined) {
      if (sf.weight_max_g == null || sf.weight_max_g > maxG) return false
    }
  }

  // Q06 Backpack (Cross-group: ONLY applies when sf.group === 'backpack' and branch is active)
  if (hasAnyOrGroup(ans.gear_groups, ['backpack']) && ans.capacity_backpack !== 'b_any' && sf.group === 'backpack') {
    const cap = sf.capacity_l
    if (cap == null) return false
    if (ans.capacity_backpack === 'b_up_to_10' && !(cap <= 10)) return false
    if (ans.capacity_backpack === 'b_10_20' && !(cap > 10 && cap <= 20)) return false
    if (ans.capacity_backpack === 'b_21_30' && !(cap >= 21 && cap <= 30)) return false
    if (ans.capacity_backpack === 'b_31_40' && !(cap >= 31 && cap <= 40)) return false
    if (ans.capacity_backpack === 'b_exact_20' && cap !== 20) return false
  }

  // Q06 Hydration (Cross-group: ONLY applies when sf.group === 'hydration' and branch is active)
  if (hasAnyOrGroup(ans.gear_groups, ['hydration']) && ans.capacity_hydration !== 'h_any' && sf.group === 'hydration') {
    const cap = sf.capacity_l
    if (cap == null) return false
    if (ans.capacity_hydration === 'h_under_05' && !(cap < 0.5)) return false
    if (ans.capacity_hydration === 'h_05_1' && !(cap >= 0.5 && cap < 1)) return false
    if (ans.capacity_hydration === 'h_1_plus' && !(cap >= 1)) return false
  }

  // Q07 Tent occupancy (Cross-group: ONLY applies when sf.group === 'tent' and branch is active)
  if (hasAnyOrGroup(ans.gear_groups, ['tent']) && ans.tent_occupancy !== 'any' && sf.group === 'tent') {
    const minPeople = TENT_PEOPLE_MIN[ans.tent_occupancy]
    if (minPeople !== undefined) {
      if (sf.tent_capacity_people == null || sf.tent_capacity_people < minPeople) return false
    }
  }

  // Q08 Sleeping bag comfort temp (Cross-group: ONLY applies when sf.group === 'sleeping_bag' and branch is active)
  if (hasAnyOrGroup(ans.gear_groups, ['sleeping_bag']) && ans.night_temperature !== 'any' && sf.group === 'sleeping_bag') {
    const c = sf.sleep_comfort_c
    if (c == null) return false
    if (ans.night_temperature === 'comfort_20' && !(c <= 20)) return false
    if (ans.night_temperature === 'comfort_10' && !(c <= 10)) return false
    if (ans.night_temperature === 'comfort_5' && !(c <= 5)) return false
    if (ans.night_temperature === 'below_5' && !(c < 5)) return false
  }

  // Q09 Audience (Cross-group: ONLY applies to backpack, footwear, clothing, wearable_accessory)
  if (
    hasAnyOrGroup(ans.gear_groups, ['backpack', 'footwear', 'clothing', 'wearable_accessory']) &&
    ans.audience !== 'any' &&
    AUDIENCE_SCOPED_GROUPS.has(sf.group)
  ) {
    const aud = sf.audience_tags || []
    if (ans.audience === 'male' && !aud.includes('male')) return false
    if (ans.audience === 'female' && !aud.includes('female')) return false
    if (ans.audience === 'adult' && !aud.some((t) => t === 'adult' || t === 'male' || t === 'female')) return false
    if (ans.audience === 'child' && !aud.includes('child')) return false
  }

  // Q10 Max item price
  if (ans.max_item_price !== 'any') {
    const maxPrice = PRICE_LIMITS[ans.max_item_price]
    if (maxPrice !== undefined) {
      if ((product.currency || 'VND') !== 'VND' || product.price > maxPrice) return false
    }
  }

  return true
}

function buildReasonTags(product: Product, ans: NormalizedFinderAnswers): string[] {
  const sf = product.spec_filters
  if (!sf) return []
  const tags: string[] = []

  // Group-specific matched specs first
  if (sf.group === 'backpack' && sf.capacity_l != null) {
    if (ans.capacity_backpack === 'b_exact_20' && sf.capacity_l === 20) {
      tags.push('Đúng dung tích 20L')
    } else {
      tags.push(`Dung tích ${sf.capacity_l}L`)
    }
  } else if (sf.group === 'hydration' && sf.capacity_l != null) {
    tags.push(`Dung tích ${sf.capacity_l} L`)
  } else if (sf.group === 'tent' && sf.tent_capacity_people != null) {
    tags.push(`Lều ${sf.tent_capacity_people} người`)
  } else if (sf.group === 'sleeping_bag' && sf.sleep_comfort_c != null) {
    tags.push(`Comfort ${sf.sleep_comfort_c}°C`)
  } else if (sf.group === 'lighting' && sf.ip_rating) {
    tags.push(`Chuẩn ${sf.ip_rating}`)
  }

  // Water protection
  const wp = sf.water_protection || []
  if (ans.water_need === 'waterproof' && wp.includes('waterproof')) {
    tags.push('Chống thấm nước')
  } else if (ans.water_need === 'resistant_only' && wp.includes('water_resistant')) {
    tags.push('Chỉ kháng nước')
  } else if (ans.water_need === 'not_waterproof' && wp.includes('not_waterproof')) {
    tags.push('Không chống thấm')
  } else if (wp.includes('waterproof')) {
    tags.push('Chống thấm nước')
  }

  // Weight
  const weightCeiling = WEIGHT_LIMITS[ans.max_item_weight]
  if (weightCeiling !== undefined && sf.weight_max_g != null) {
    const ceilingStr = weightCeiling >= 1000 ? `${weightCeiling / 1000}kg` : `${weightCeiling}g`
    tags.push(`Trọng lượng ${sf.weight_max_g}g ≤ ${ceilingStr}`)
  } else if (sf.weight_max_g != null) {
    tags.push(`Trọng lượng ${product.weightFormatted || `${sf.weight_max_g}g`}`)
  }

  // Activity
  const activityShortLabels: Record<string, string> = {
    hiking: 'Hiking dã ngoại',
    trekking: 'Trekking việt dã',
    snow_hiking: 'Leo núi trên tuyết',
    camping: 'Cắm trại',
  }
  if (ans.activity !== 'any' && sf.activity_tags?.includes(ans.activity)) {
    tags.push(activityShortLabels[ans.activity] || ans.activity)
  }

  // Weather
  const weatherShortLabels: Record<string, string> = {
    dry_fair: 'Thời tiết khô ráo',
    cool_mild: 'Thời tiết mát',
    cold: 'Giữ ấm trời lạnh',
    rain: 'Phù hợp trời mưa',
    windy: 'Chắn gió',
  }
  if (ans.weather !== 'any' && weatherShortLabels[ans.weather]) {
    tags.push(weatherShortLabels[ans.weather])
  }

  // Audience
  const audienceShortLabels: Record<string, string> = {
    male: 'Thiết kế nam',
    female: 'Thiết kế nữ',
    adult: 'Người lớn',
    child: 'Trẻ em',
  }
  if (ans.audience !== 'any' && AUDIENCE_SCOPED_GROUPS.has(sf.group) && audienceShortLabels[ans.audience]) {
    tags.push(audienceShortLabels[ans.audience])
  }

  // Price
  const priceCeiling = PRICE_LIMITS[ans.max_item_price]
  if (priceCeiling !== undefined) {
    const formattedLimit = new Intl.NumberFormat('vi-VN').format(priceCeiling)
    tags.push(`Phù hợp giá ≤ ${formattedLimit}đ`)
  }

  if (tags.length === 0) {
    tags.push(GEAR_GROUP_LABELS[sf.group] || sf.group)
  }

  return Array.from(new Set(tags)).slice(0, 4)
}

type UserChoiceChip = {
  label: string
  valueText: string
  questionId?: string
  removableKey?: string
  removeValue?: string
}

function buildUserChoicesSummary(ans: NormalizedFinderAnswers): UserChoiceChip[] {
  const choices: UserChoiceChip[] = []

  if (ans.gear_groups.length === 0 || ans.gear_groups.includes('any')) {
    choices.push({ label: 'Nhóm trang bị', valueText: 'Xem tất cả các nhóm', questionId: 'gear_groups' })
  } else {
    for (const g of ans.gear_groups) {
      choices.push({
        label: 'Nhóm',
        valueText: GEAR_GROUP_LABELS[g] || g,
        questionId: 'gear_groups',
        removableKey: 'gear_groups',
        removeValue: g,
      })
    }
  }

  const findOptionLabel = (qId: string, val: string): string => {
    const q = FINDER_QUESTIONS.find((item) => item.id === qId)
    return q?.options?.find((o) => o.value === val)?.label || val
  }

  if (ans.activity !== 'any') {
    choices.push({
      label: 'Hoạt động',
      valueText: findOptionLabel('activity', ans.activity),
      questionId: 'activity',
      removableKey: 'activity',
      removeValue: 'any',
    })
  }
  if (ans.weather !== 'any') {
    choices.push({
      label: 'Thời tiết',
      valueText: findOptionLabel('weather', ans.weather),
      questionId: 'weather',
      removableKey: 'weather',
      removeValue: 'any',
    })
  }
  if (ans.water_need !== 'any') {
    choices.push({
      label: 'Chống nước',
      valueText: findOptionLabel('water_need', ans.water_need),
      questionId: 'water_need',
      removableKey: 'water_need',
      removeValue: 'any',
    })
  }
  if (ans.max_item_weight !== 'any') {
    choices.push({
      label: 'Trọng lượng',
      valueText: findOptionLabel('max_item_weight', ans.max_item_weight),
      questionId: 'max_item_weight',
      removableKey: 'max_item_weight',
      removeValue: 'any',
    })
  }

  const q6 = FINDER_QUESTIONS.find((q) => q.id === 'capacity')
  if (hasAnyOrGroup(ans.gear_groups, ['backpack']) && ans.capacity_backpack !== 'b_any') {
    const opt = q6?.groups?.[0]?.options.find((o) => o.value === ans.capacity_backpack)
    if (opt) {
      choices.push({
        label: 'Dung tích balo',
        valueText: opt.label,
        questionId: 'capacity',
        removableKey: 'capacity_backpack',
        removeValue: 'b_any',
      })
    }
  }
  if (hasAnyOrGroup(ans.gear_groups, ['hydration']) && ans.capacity_hydration !== 'h_any') {
    const opt = q6?.groups?.[1]?.options.find((o) => o.value === ans.capacity_hydration)
    if (opt) {
      choices.push({
        label: 'Dung tích bình',
        valueText: opt.label,
        questionId: 'capacity',
        removableKey: 'capacity_hydration',
        removeValue: 'h_any',
      })
    }
  }
  if (hasAnyOrGroup(ans.gear_groups, ['tent']) && ans.tent_occupancy !== 'any') {
    choices.push({
      label: 'Số người/lều',
      valueText: findOptionLabel('tent_occupancy', ans.tent_occupancy),
      questionId: 'tent_occupancy',
      removableKey: 'tent_occupancy',
      removeValue: 'any',
    })
  }
  if (hasAnyOrGroup(ans.gear_groups, ['sleeping_bag']) && ans.night_temperature !== 'any') {
    choices.push({
      label: 'Nhiệt độ ngủ',
      valueText: findOptionLabel('night_temperature', ans.night_temperature),
      questionId: 'night_temperature',
      removableKey: 'night_temperature',
      removeValue: 'any',
    })
  }
  if (hasAnyOrGroup(ans.gear_groups, ['backpack', 'footwear', 'clothing', 'wearable_accessory']) && ans.audience !== 'any') {
    choices.push({
      label: 'Đối tượng',
      valueText: findOptionLabel('audience', ans.audience),
      questionId: 'audience',
      removableKey: 'audience',
      removeValue: 'any',
    })
  }
  if (ans.max_item_price !== 'any') {
    choices.push({
      label: 'Ngân sách',
      valueText: findOptionLabel('max_item_price', ans.max_item_price),
      questionId: 'max_item_price',
      removableKey: 'max_item_price',
      removeValue: 'any',
    })
  }

  return choices
}

function computeActiveBranches(groups: string[]) {
  const hasAny = groups.includes('any')
  return {
    capacity_backpack: hasAny || groups.includes('backpack'),
    capacity_hydration: hasAny || groups.includes('hydration'),
    tent_occupancy: hasAny || groups.includes('tent'),
    night_temperature: hasAny || groups.includes('sleeping_bag'),
    audience:
      hasAny ||
      groups.some((g) => ['backpack', 'footwear', 'clothing', 'wearable_accessory'].includes(g)),
  }
}

function computeGroupCounts(products: Product[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const p of products) {
    const grp = p.spec_filters?.group
    if (grp) {
      counts[grp] = (counts[grp] || 0) + 1
    }
  }
  return counts
}

function computeRelaxationSuggestions(
  specCatalog: Product[],
  ans: NormalizedFinderAnswers
): {
  suggestions: FinderRelaxationSuggestion[]
  narrowingCondition: { questionId: string; label: string } | null
} {
  const candidates: Array<FinderRelaxationSuggestion & { priority: number }> = []
  const seenPatches = new Set<string>()

  const testPatch = (
    id: string,
    label: string,
    description: string,
    patch: Record<string, unknown>,
    priority: number
  ) => {
    const patchKey = JSON.stringify(patch)
    if (seenPatches.has(patchKey)) return
    const merged: NormalizedFinderAnswers = { ...ans, ...patch } as NormalizedFinderAnswers
    const count = specCatalog.filter((p) => matchesFinderFilters(p, merged)).length
    if (count > 0) {
      seenPatches.add(patchKey)
      candidates.push({ id, label, description, patch, estimatedCount: count, priority })
    }
  }

  // Step-down relaxations for tent occupancy (preserve group intent)
  if (hasAnyOrGroup(ans.gear_groups, ['tent']) && ans.tent_occupancy === 'people_4') {
    testPatch(
      'relax_tent_3p',
      'Chuyển sang Lều từ 3 người',
      'Lều hiện có sức chứa tối đa 3 người — phù hợp nhóm 3 người hoặc chia 2 lều.',
      { tent_occupancy: 'people_3' },
      1
    )
    testPatch(
      'relax_tent_2p',
      'Chuyển sang Lều từ 2 người',
      'Hiển thị toàn bộ lều từ 2 đến 3 người phù hợp các tiêu chí còn lại.',
      { tent_occupancy: 'people_2' },
      2
    )
  } else if (hasAnyOrGroup(ans.gear_groups, ['tent']) && ans.tent_occupancy !== 'any') {
    testPatch(
      'relax_tent_any',
      'Bỏ giới hạn số người mỗi lều',
      'Hiển thị mọi mẫu lều đang có trong danh mục.',
      { tent_occupancy: 'any' },
      3
    )
  }

  // Step-up relaxations for sleeping bag comfort temperature
  if (hasAnyOrGroup(ans.gear_groups, ['sleeping_bag']) && ans.night_temperature === 'below_5') {
    testPatch(
      'relax_temp_comfort_5',
      'Chọn Túi ngủ Comfort 5°C – 10°C',
      'Ngưỡng Comfort thấp nhất hiện có trong danh mục là 5°C.',
      { night_temperature: 'comfort_5' },
      1
    )
    testPatch(
      'relax_temp_comfort_10',
      'Mở rộng lên Comfort từ 10°C',
      'Bao gồm các mẫu túi ngủ giữ ấm từ 5°C đến 10°C.',
      { night_temperature: 'comfort_10' },
      2
    )
    testPatch(
      'relax_temp_comfort_20',
      'Mở rộng lên Comfort từ 20°C',
      'Xem tất cả các mẫu túi ngủ giữ ấm hiện có.',
      { night_temperature: 'comfort_20' },
      3
    )
  } else if (hasAnyOrGroup(ans.gear_groups, ['sleeping_bag']) && ans.night_temperature !== 'any') {
    testPatch(
      'relax_temp_any',
      'Bỏ giới hạn nhiệt độ túi ngủ',
      'Hiển thị toàn bộ túi ngủ theo các tiêu chí còn lại.',
      { night_temperature: 'any' },
      3
    )
  }

  // Price step-up and full removal
  const priceTiers = ['price_250000', 'price_500000', 'price_1000000', 'price_1500000']
  const priceLabels: Record<string, string> = {
    price_500000: '500.000 đ',
    price_1000000: '1.000.000 đ',
    price_1500000: '1.500.000 đ',
  }
  const pIdx = priceTiers.indexOf(ans.max_item_price)
  if (pIdx !== -1) {
    if (pIdx + 1 < priceTiers.length) {
      const nextTier = priceTiers[pIdx + 1]
      testPatch(
        `relax_price_${nextTier}`,
        `Nới ngân sách lên ${priceLabels[nextTier]}`,
        'Tăng mức chi tối đa thêm một bậc mà vẫn giữ các thông số kỹ thuật.',
        { max_item_price: nextTier },
        2
      )
    }
    testPatch(
      'relax_price_any',
      'Bỏ giới hạn ngân sách',
      'Xem tất cả sản phẩm đạt thông số kỹ thuật bất kể mức giá.',
      { max_item_price: 'any' },
      4
    )
  }

  // Water protection step-down (waterproof -> resistant_only -> any)
  if (ans.water_need === 'waterproof') {
    testPatch(
      'relax_water_resistant',
      'Chuyển sang mức Chỉ kháng nước',
      'Mở rộng sang các sản phẩm trượt nước nhẹ / kháng nước bề mặt.',
      { water_need: 'resistant_only' },
      2
    )
    testPatch(
      'relax_water_any',
      'Bỏ yêu cầu mức chống nước',
      'Không lọc theo nhãn chống thấm hoặc kháng nước.',
      { water_need: 'any' },
      4
    )
  } else if (ans.water_need !== 'any') {
    testPatch(
      'relax_water_any',
      'Bỏ yêu cầu mức chống nước',
      'Không lọc theo nhãn chống thấm hoặc kháng nước.',
      { water_need: 'any' },
      4
    )
  }

  // Weight step-up and full removal
  const weightTiers = ['max_250', 'max_500', 'max_1000', 'max_2000']
  const weightLabels: Record<string, string> = {
    max_500: '500 g',
    max_1000: '1 kg',
    max_2000: '2 kg',
  }
  const wIdx = weightTiers.indexOf(ans.max_item_weight)
  if (wIdx !== -1) {
    if (wIdx + 1 < weightTiers.length) {
      const nextTier = weightTiers[wIdx + 1]
      testPatch(
        `relax_weight_${nextTier}`,
        `Nới trọng lượng tối đa lên ${weightLabels[nextTier]}`,
        'Mở rộng ngưỡng trọng lượng mỗi món thêm một bậc.',
        { max_item_weight: nextTier },
        2
      )
    }
    testPatch(
      'relax_weight_any',
      'Bỏ giới hạn trọng lượng',
      'Hiển thị cả những mẫu chưa ghi hoặc nặng hơn ngưỡng đã chọn.',
      { max_item_weight: 'any' },
      4
    )
  }

  if (hasAnyOrGroup(ans.gear_groups, ['backpack']) && ans.capacity_backpack !== 'b_any') {
    testPatch(
      'relax_cap_backpack',
      'Bỏ giới hạn dung tích balo',
      'Xem mọi dung tích balo đáp ứng các điều kiện còn lại.',
      { capacity_backpack: 'b_any' },
      3
    )
  }

  if (hasAnyOrGroup(ans.gear_groups, ['hydration']) && ans.capacity_hydration !== 'h_any') {
    testPatch(
      'relax_cap_hydration',
      'Bỏ giới hạn dung tích bình nước',
      'Xem mọi dung tích bình nước và cốc giữ nhiệt phù hợp.',
      { capacity_hydration: 'h_any' },
      3
    )
  }

  if (ans.weather !== 'any') {
    testPatch(
      'relax_weather_any',
      'Bỏ điều kiện thời tiết',
      'Hiển thị thêm các sản phẩm dùng được cho nhiều điều kiện thời tiết.',
      { weather: 'any' },
      4
    )
  }

  if (ans.activity !== 'any') {
    testPatch(
      'relax_activity_any',
      'Mở rộng sang mọi hoạt động',
      'Không giới hạn theo một hoạt động dã ngoại duy nhất.',
      { activity: 'any' },
      5
    )
  }

  if (
    hasAnyOrGroup(ans.gear_groups, ['backpack', 'footwear', 'clothing', 'wearable_accessory']) &&
    ans.audience !== 'any'
  ) {
    testPatch(
      'relax_audience_any',
      'Xem mọi đối tượng sử dụng',
      'Hiển thị cả các mẫu nam, nữ và mọi form dáng.',
      { audience: 'any' },
      5
    )
  }

  // If single-criterion relaxations all yield 0 (2+ conflicting constraints), try same-group paired & group-only relaxations
  if (candidates.length === 0) {
    if (ans.weather !== 'any' && ans.water_need !== 'any') {
      testPatch(
        'relax_weather_water_any',
        'Bỏ điều kiện thời tiết & chống nước',
        'Giữ nhóm trang bị và ngân sách đã chọn, mở rộng thời tiết và độ chống thấm.',
        { weather: 'any', water_need: 'any' },
        5
      )
    }
    if (ans.weather !== 'any' && ans.max_item_price !== 'any') {
      testPatch(
        'relax_weather_price_any',
        'Bỏ điều kiện thời tiết & giới hạn giá',
        'Giữ nhóm trang bị và yêu cầu chống nước, hiển thị mọi mức giá.',
        { weather: 'any', max_item_price: 'any' },
        5
      )
    }
    if (ans.water_need !== 'any' && ans.max_item_price !== 'any') {
      testPatch(
        'relax_water_price_any',
        'Bỏ yêu cầu chống nước & giới hạn giá',
        'Giữ nhóm trang bị và điều kiện thời tiết, bỏ lọc chống nước và mức giá.',
        { water_need: 'any', max_item_price: 'any' },
        5
      )
    }
    if (ans.activity !== 'any' && ans.max_item_price !== 'any') {
      testPatch(
        'relax_activity_price_any',
        'Mở rộng hoạt động & bỏ giới hạn giá',
        'Giữ nhóm trang bị đã chọn, hiển thị sản phẩm ở mọi hoạt động và mức giá.',
        { activity: 'any', max_item_price: 'any' },
        5
      )
    }
    if (ans.max_item_weight !== 'any' && ans.max_item_price !== 'any') {
      testPatch(
        'relax_weight_price_any',
        'Bỏ giới hạn trọng lượng & ngân sách',
        'Giữ nhóm trang bị và các điều kiện kỹ thuật khác.',
        { max_item_weight: 'any', max_item_price: 'any' },
        5
      )
    }
    if (ans.gear_groups.length > 0 && !ans.gear_groups.includes('any')) {
      testPatch(
        'relax_keep_group_only',
        'Xem toàn bộ sản phẩm thuộc nhóm đã chọn',
        'Giữ nguyên nhóm trang bị bạn đang tìm và bỏ tạm các bộ lọc chi tiết.',
        {
          activity: 'any',
          weather: 'any',
          water_need: 'any',
          max_item_weight: 'any',
          max_item_price: 'any',
          audience: 'any',
          capacity_backpack: 'b_any',
          capacity_hydration: 'h_any',
          tent_occupancy: 'any',
          night_temperature: 'any',
        },
        6
      )
    }
  }

  // Only broaden gear_groups if relaxing attributes within chosen groups yielded nothing
  if (candidates.length === 0 && ans.gear_groups.length > 0 && !ans.gear_groups.includes('any')) {
    testPatch(
      'relax_groups_any',
      'Mở rộng sang tất cả nhóm trang bị',
      'Giữ các tiêu chí hiện tại và tìm trên toàn bộ danh mục.',
      { gear_groups: ['any'] },
      7
    )
  }

  // Sort by estimatedCount descending, then priority ascending
  candidates.sort((a, b) => b.estimatedCount - a.estimatedCount || a.priority - b.priority)
  const topSuggestions: FinderRelaxationSuggestion[] = candidates
    .slice(0, 4)
    .map((item) => ({
      id: item.id,
      label: item.label,
      description: item.description,
      patch: item.patch,
      estimatedCount: item.estimatedCount,
    }))

  let narrowingCondition: { questionId: string; label: string } | null = null
  if (topSuggestions.length > 0) {
    const firstKey = Object.keys(topSuggestions[0].patch)[0]
    const qLabels: Record<string, { questionId: string; label: string }> = {
      tent_occupancy: { questionId: 'tent_occupancy', label: 'Sức chứa lều' },
      night_temperature: { questionId: 'night_temperature', label: 'Nhiệt độ túi ngủ' },
      max_item_price: { questionId: 'max_item_price', label: 'Ngân sách tối đa' },
      max_item_weight: { questionId: 'max_item_weight', label: 'Trọng lượng tối đa' },
      capacity_backpack: { questionId: 'capacity', label: 'Dung tích balo' },
      capacity_hydration: { questionId: 'capacity', label: 'Dung tích bình nước' },
      water_need: { questionId: 'water_need', label: 'Mức chống nước' },
      weather: { questionId: 'weather', label: 'Điều kiện thời tiết' },
      activity: { questionId: 'activity', label: 'Hoạt động sử dụng' },
      audience: { questionId: 'audience', label: 'Đối tượng sử dụng' },
      gear_groups: { questionId: 'gear_groups', label: 'Nhóm trang bị' },
    }
    narrowingCondition = qLabels[firstKey] || null
  }

  return { suggestions: topSuggestions, narrowingCondition }
}

function computeNearMatchProducts(
  specCatalog: Product[],
  ans: NormalizedFinderAnswers
): FinderNearMatchProduct[] {
  const isAllGroups = ans.gear_groups.length === 0 || ans.gear_groups.includes('any')
  const groupPool = isAllGroups
    ? specCatalog
    : specCatalog.filter((p) => p.spec_filters && ans.gear_groups.includes(p.spec_filters.group))

  const activityNames: Record<string, string> = {
    hiking: 'Hiking',
    trekking: 'Trekking',
    snow_hiking: 'Leo núi trên tuyết',
    camping: 'Cắm trại',
  }
  const weatherNames: Record<string, string> = {
    dry_fair: 'thời tiết khô ráo',
    cool_mild: 'thời tiết mát',
    cold: 'trời lạnh',
    rain: 'trời mưa',
    windy: 'có gió',
  }

  const scored = groupPool.map((product) => {
    const sf = product.spec_filters!
    const mismatchNotes: string[] = []
    let matchedCount = 0

    // Activity
    if (ans.activity !== 'any') {
      if (sf.activity_tags?.includes(ans.activity)) {
        matchedCount++
      } else {
        mismatchNotes.push(`Chưa gắn nhãn ${activityNames[ans.activity] || ans.activity}`)
      }
    }

    // Weather
    if (ans.weather !== 'any') {
      const wTags = sf.weather_tags || []
      const ok =
        (ans.weather === 'dry_fair' && (wTags.includes('dry') || wTags.includes('fair'))) ||
        (ans.weather === 'cool_mild' && (wTags.includes('cool') || wTags.includes('mild'))) ||
        (ans.weather === 'cold' && wTags.includes('cold')) ||
        (ans.weather === 'rain' && (wTags.includes('rainy') || (sf.rain_levels && sf.rain_levels.length >= 1))) ||
        (ans.weather === 'windy' && wTags.includes('windy'))

      if (ok) {
        matchedCount++
      } else {
        mismatchNotes.push(`Chưa gắn nhãn ${weatherNames[ans.weather] || ans.weather}`)
      }
    }

    // Water need
    if (ans.water_need !== 'any') {
      const wp = sf.water_protection || []
      const ok =
        (ans.water_need === 'waterproof' && wp.includes('waterproof')) ||
        (ans.water_need === 'resistant_only' && wp.includes('water_resistant') && !wp.includes('waterproof')) ||
        (ans.water_need === 'not_waterproof' && wp.includes('not_waterproof') && !wp.includes('waterproof'))

      if (ok) {
        matchedCount++
      } else if (wp.includes('waterproof')) {
        mismatchNotes.push('Có chống thấm nước')
      } else if (wp.includes('water_resistant')) {
        mismatchNotes.push('Chỉ kháng nước nhẹ')
      } else if (wp.includes('not_waterproof')) {
        mismatchNotes.push('Không chống thấm nước')
      } else if (sf.ip_rating) {
        mismatchNotes.push(`Đạt chuẩn ${sf.ip_rating}`)
      } else {
        mismatchNotes.push('Chưa có thông số chống nước')
      }
    }

    // Weight
    if (ans.max_item_weight !== 'any') {
      const maxG = WEIGHT_LIMITS[ans.max_item_weight]
      if (sf.weight_max_g != null && sf.weight_max_g <= maxG) {
        matchedCount++
      } else if (sf.weight_max_g == null) {
        mismatchNotes.push('Chưa có thông số trọng lượng')
      } else {
        mismatchNotes.push(`Trọng lượng ${product.weightFormatted || `${sf.weight_max_g} g`}`)
      }
    }

    // Backpack capacity
    if (hasAnyOrGroup(ans.gear_groups, ['backpack']) && ans.capacity_backpack !== 'b_any' && sf.group === 'backpack') {
      const cap = sf.capacity_l
      const ok =
        cap != null &&
        ((ans.capacity_backpack === 'b_up_to_10' && cap <= 10) ||
          (ans.capacity_backpack === 'b_10_20' && cap > 10 && cap <= 20) ||
          (ans.capacity_backpack === 'b_21_30' && cap >= 21 && cap <= 30) ||
          (ans.capacity_backpack === 'b_31_40' && cap >= 31 && cap <= 40) ||
          (ans.capacity_backpack === 'b_exact_20' && cap === 20))
      if (ok) {
        matchedCount++
      } else {
        mismatchNotes.push(cap != null ? `Dung tích ${cap} L` : 'Chưa có thông số dung tích')
      }
    }

    // Hydration capacity
    if (hasAnyOrGroup(ans.gear_groups, ['hydration']) && ans.capacity_hydration !== 'h_any' && sf.group === 'hydration') {
      const cap = sf.capacity_l
      const ok =
        cap != null &&
        ((ans.capacity_hydration === 'h_under_05' && cap < 0.5) ||
          (ans.capacity_hydration === 'h_05_1' && cap >= 0.5 && cap < 1) ||
          (ans.capacity_hydration === 'h_1_plus' && cap >= 1))
      if (ok) {
        matchedCount++
      } else {
        mismatchNotes.push(cap != null ? `Dung tích ${cap} L` : 'Chưa có thông số dung tích')
      }
    }

    // Tent occupancy
    if (hasAnyOrGroup(ans.gear_groups, ['tent']) && ans.tent_occupancy !== 'any' && sf.group === 'tent') {
      const minPeople = TENT_PEOPLE_MIN[ans.tent_occupancy]
      if (sf.tent_capacity_people != null && sf.tent_capacity_people >= minPeople) {
        matchedCount++
      } else {
        mismatchNotes.push(
          sf.tent_capacity_people != null
            ? `Sức chứa tối đa ${sf.tent_capacity_people} người`
            : 'Chưa rõ sức chứa lều'
        )
      }
    }

    // Sleeping bag comfort temp
    if (hasAnyOrGroup(ans.gear_groups, ['sleeping_bag']) && ans.night_temperature !== 'any' && sf.group === 'sleeping_bag') {
      const c = sf.sleep_comfort_c
      const ok =
        c != null &&
        ((ans.night_temperature === 'comfort_20' && c <= 20) ||
          (ans.night_temperature === 'comfort_10' && c <= 10) ||
          (ans.night_temperature === 'comfort_5' && c <= 5) ||
          (ans.night_temperature === 'below_5' && c < 5))
      if (ok) {
        matchedCount++
      } else {
        mismatchNotes.push(c != null ? `Ngưỡng Comfort ${c}°C` : 'Chưa rõ nhiệt độ Comfort')
      }
    }

    // Audience
    if (
      hasAnyOrGroup(ans.gear_groups, ['backpack', 'footwear', 'clothing', 'wearable_accessory']) &&
      ans.audience !== 'any' &&
      AUDIENCE_SCOPED_GROUPS.has(sf.group)
    ) {
      const aud = sf.audience_tags || []
      const ok =
        (ans.audience === 'male' && aud.includes('male')) ||
        (ans.audience === 'female' && aud.includes('female')) ||
        (ans.audience === 'adult' && aud.some((t) => t === 'adult' || t === 'male' || t === 'female')) ||
        (ans.audience === 'child' && aud.includes('child'))
      if (ok) {
        matchedCount++
      } else {
        mismatchNotes.push('Khác đối tượng sử dụng')
      }
    }

    // Price
    if (ans.max_item_price !== 'any') {
      const maxPrice = PRICE_LIMITS[ans.max_item_price]
      if ((product.currency || 'VND') === 'VND' && product.price <= maxPrice) {
        matchedCount++
      } else {
        const formatted = new Intl.NumberFormat('vi-VN').format(product.price)
        mismatchNotes.push(`Khác ngân sách: ${formatted} đ`)
      }
    }

    return {
      product,
      group: sf.group,
      groupName: GEAR_GROUP_LABELS[sf.group] || sf.group,
      mismatchNotes: mismatchNotes.slice(0, 3),
      mismatchTotal: mismatchNotes.length,
      matchedCount,
    }
  })

  scored.sort(
    (a, b) =>
      a.mismatchTotal - b.mismatchTotal ||
      b.matchedCount - a.matchedCount ||
      Number(b.product.stock > 0) - Number(a.product.stock > 0) ||
      a.product.price - b.product.price
  )

  return scored.slice(0, 4).map(({ product, group, groupName, mismatchNotes }) => ({
    product,
    group,
    groupName,
    mismatchNotes,
  }))
}

function mapCategoryToGearGroup(categoryId: string): GearGroup {
  if (categoryId === 'backpacks') return 'backpack'
  if (categoryId === 'footwear') return 'footwear'
  if (categoryId === 'apparel') return 'clothing'
  if (categoryId === 'camping-tents') return 'tent'
  return 'accessory'
}

function matchRelevantBundles(
  matchedProducts: Product[],
  ans: NormalizedFinderAnswers
): Array<Bundle & { reasons?: string[]; reasonTags?: string[]; reasonText?: string }> {
  // If user requested a specific single group (e.g. tent 4p, sleeping_bag <5C) and 0 products matched, stay honest
  if (matchedProducts.length === 0) return []

  const matchedIds = new Set(matchedProducts.map((p) => p.id))
  const isAllGroups = ans.gear_groups.length === 0 || ans.gear_groups.includes('any')

  return PRESET_BUNDLES.filter((bundle) => {
    // Activity filter: preset bundles only cover hiking, trekking, camping
    if (ans.activity !== 'any') {
      if (bundle.activity.toLowerCase() !== ans.activity.toLowerCase()) return false
    }

    if (!isAllGroups) {
      const hasGroupOverlap = bundle.components.some((comp) => {
        const prod = allProducts.find((p) => p.id === comp.productId)
        const group = prod?.spec_filters?.group || (prod ? mapCategoryToGearGroup(prod.category.id) : 'accessory')
        return ans.gear_groups.includes(group)
      })
      if (!hasGroupOverlap) return false
    }

    // If user applied specific attribute filters beyond group+activity, ensure at least 1 component in bundle fits or relates
    const hasSpecificConstraint =
      ans.weather !== 'any' ||
      ans.water_need !== 'any' ||
      ans.max_item_weight !== 'any' ||
      ans.capacity_backpack !== 'b_any' ||
      ans.capacity_hydration !== 'h_any' ||
      ans.tent_occupancy !== 'any' ||
      ans.night_temperature !== 'any' ||
      ans.max_item_price !== 'any'

    if (hasSpecificConstraint) {
      const hasMatchedComponent = bundle.components.some((c) => matchedIds.has(c.productId))
      const bundleActivityMatches = ans.activity !== 'any' && bundle.activity === ans.activity
      if (!hasMatchedComponent && !bundleActivityMatches) return false
    }

    return true
  }).map((b) => ({
    ...b,
    reasons: [`Tiết kiệm ${b.discountPercent}% trọn bộ`, `Phù hợp hoạt động ${b.activity}`, 'Đồng bộ các món thiết yếu'],
    reasonTags: [`Tiết kiệm ${b.discountPercent}%`, `${b.components.length} món đồng bộ`, b.totalWeightFormatted || 'Trọng lượng tối ưu'],
    reasonText: `Gói trang bị đồng bộ theo hoạt động ${b.activity}, giúp tối ưu chi phí hơn ${b.discountPercent}% so với mua lẻ từng món.`,
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Mock Adapter Export Implementation
// ─────────────────────────────────────────────────────────────────────────────
export const mockAdapter = {
  async getProducts(params?: {
    category?: string
    collection?: string
    search?: string
    brand?: string
    priceRange?: string
    minPrice?: number
    maxPrice?: number
    stockOnly?: boolean
    sort?: string
    page?: number
    limit?: number
  }): Promise<{ products: Product[]; count: number; totalPages: number }> {
    let list = filterProductsByCollection(
      getEffectiveCatalog().filter((p) => !p.isHidden),
      params?.collection
    )

    const category = (params?.category || '').trim().toLowerCase()
    if (category && category !== 'all' && category !== 'default') {
      list = list.filter((p) => p.category.id.toLowerCase() === category)
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      list = list.filter((p) => {
        const hay = `${p.name} ${p.brand} ${p.sku} ${p.category.name} ${p.tags?.join(' ') || ''}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
        return hay.includes(q)
      })
    }

    const brand = (params?.brand || '').trim().toLowerCase()
    if (brand && brand !== 'all' && brand !== 'default') {
      list = list.filter((p) => p.brand.trim().toLowerCase() === brand)
    }

    const { min: resolvedMinPrice, max: resolvedMaxPrice } = resolvePriceBounds(
      params?.priceRange,
      params?.minPrice,
      params?.maxPrice
    )
    if (resolvedMinPrice !== undefined) {
      list = list.filter((p) => p.price >= resolvedMinPrice)
    }
    if (resolvedMaxPrice !== undefined) {
      list = list.filter((p) => p.price <= resolvedMaxPrice)
    }

    if (params?.stockOnly) {
      list = list.filter((p) => p.stockStatus !== 'outofstock')
    }

    // Sort
    const sort = (params?.sort || 'default').trim().toLowerCase()
    if (sort === 'price_asc') {
      list.sort((a, b) => a.price - b.price || a.id.localeCompare(b.id))
    } else if (sort === 'price_desc') {
      list.sort((a, b) => b.price - a.price || a.id.localeCompare(b.id))
    } else if (sort === 'rating') {
      list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0))
    } else if (sort === 'name_asc') {
      list.sort((a, b) => a.name.localeCompare(b.name, 'vi'))
    }

    const count = list.length
    const rawLimit = Number(params?.limit)
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.floor(rawLimit) : 12
    const totalPages = Math.ceil(count / limit) || 1
    const rawPage = Number(params?.page)
    const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1
    const page = Math.min(requestedPage, totalPages)
    const paginated = list.slice((page - 1) * limit, page * limit)

    return { products: paginated, count, totalPages }
  },

  async getCollectionBrands(collection?: string): Promise<Array<{ name: string; value: string; count: number }>> {
    const scoped = filterProductsByCollection(
      getEffectiveCatalog().filter((p) => !p.isHidden),
      collection
    )
    const counts = new Map<string, number>()
    for (const p of scoped) {
      const b = p.brand?.trim()
      if (b) {
        counts.set(b, (counts.get(b) || 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, value: name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi'))
  },

  async getProductByHandle(handle: string): Promise<Product | null> {
    const p = allProducts.find((x) => x.handle === handle || x.id === handle || x.slug === handle || x.sku === handle)
    if (!p) return null
    const eff = getEffectiveProduct(p)
    return eff.isHidden ? null : eff
  },

  async getCollections(): Promise<Collection[]> {
    return COLLECTIONS
  },

  async getBundles(activity?: string): Promise<Bundle[]> {
    const bundles = PRESET_BUNDLES.map(getEffectiveBundle)
    if (!activity) return bundles
    return bundles.filter((b) => b.activity.toLowerCase() === activity.toLowerCase())
  },

  async getBundleByHandle(handle: string): Promise<Bundle | null> {
    const found = PRESET_BUNDLES.find((b) => b.handle === handle || b.id === handle)
    return found ? getEffectiveBundle(found) : null
  },

  async getBundlesForProduct(productId: string): Promise<Bundle[]> {
    return PRESET_BUNDLES.map(getEffectiveBundle).filter((b) =>
      b.components.some((c) => c.productId === productId)
    )
  },

  async previewBundleCustomization(bundleId: string, selectedProductIds: string[]): Promise<Bundle> {
    const rawBase = PRESET_BUNDLES.find((b) => b.id === bundleId || b.handle === bundleId) || PRESET_BUNDLES[0]
    const baseBundle = getEffectiveBundle(rawBase)

    // Ready-made bundles have locked components
    if (!baseBundle.isCustomizable) {
      return baseBundle
    }

    // Mandatory rule: components marked required MUST NOT be omitted
    const requiredProductIds = baseBundle.components.filter((c) => c.required).map((c) => c.productId)
    const effectiveSelectedIds = Array.from(new Set([...requiredProductIds, ...selectedProductIds]))

    const selectedProducts: Product[] = effectiveSelectedIds
      .map((id) => allProducts.find((p) => p.id === id))
      .filter((p): p is Product => !!p)
      .map(getEffectiveProduct)

    const orig = selectedProducts.reduce((acc, p) => acc + p.price, 0)

    // Tiered discount rule: 3 items: 10%, 4 items: 15%, 5+ items: 20%, < 3 items: 0%
    const adminOverrideRate = getOpsState().bundleOverrides[baseBundle.id]?.discountPercent
    const discountPercent =
      adminOverrideRate !== undefined && selectedProducts.length === baseBundle.components.length
        ? adminOverrideRate
        : calculateBundleTierDiscount(selectedProducts.length)
    const finalPrice = Math.round(orig * (1 - discountPercent / 100))
    const savings = orig - finalPrice
    const weightGrams = selectedProducts.reduce((acc, p) => acc + (p.weightGrams || 500), 0)
    const weightFormatted = weightGrams >= 1000 ? `${(weightGrams / 1000).toFixed(1)}kg` : `${weightGrams}g`

    const updatedIdsSet = new Set(selectedProducts.map((p) => p.id))
    const updatedComponents: BundleComponent[] = selectedProducts.map((p) => {
      const existingComp = baseBundle.components.find((c) => c.productId === p.id)
      return buildBundleComponentItem(
        p,
        existingComp ? existingComp.required : false,
        resolveCategoryGroupForProduct(p, existingComp?.categoryGroup),
        existingComp?.groupName,
        updatedIdsSet
      )
    })

    const adminDisabled = getOpsState().bundleOverrides[baseBundle.id]?.isAvailable === false
    const isAvailable =
      !adminDisabled && selectedProducts.every((p) => p.stock > 0 && p.stockStatus !== 'outofstock' && !p.isHidden)

    return {
      ...baseBundle,
      price: finalPrice,
      bundlePrice: finalPrice,
      originalPrice: orig,
      savings,
      savingsAmount: savings,
      discountPercentage: discountPercent,
      discountPercent,
      tierDiscountRate: discountPercent,
      totalWeightGrams: weightGrams,
      totalWeightFormatted: weightFormatted,
      isAvailable,
      components: updatedComponents,
    }
  },

  async getFinderConfig(activity?: string): Promise<FinderQuestion[]> {
    if (activity) {
      // Reserved for activity-specific filtering when backend is integrated
    }
    return FINDER_QUESTIONS
  },

  async getFinderQuestions(): Promise<FinderQuestion[]> {
    return FINDER_QUESTIONS
  },

  async previewFinderMatch(answers: Record<string, unknown>): Promise<FinderPreviewResult> {
    const ans = normalizeFinderAnswers(answers)
    const specCatalog = allProducts.filter((p) => Boolean(p.hasSpecFilters && p.spec_filters))
    const matchedProducts = specCatalog.filter((p) => matchesFinderFilters(p, ans))
    const groupCounts = computeGroupCounts(matchedProducts)
    const activeBranches = computeActiveBranches(ans.gear_groups)

    let narrowingCondition: { questionId: string; label: string } | null = null
    let relaxationSuggestions: FinderRelaxationSuggestion[] = []
    if (matchedProducts.length === 0) {
      const relaxed = computeRelaxationSuggestions(specCatalog, ans)
      relaxationSuggestions = relaxed.suggestions
      narrowingCondition = relaxed.narrowingCondition
    }

    return {
      matchedCount: matchedProducts.length,
      totalSpecCatalogCount: specCatalog.length,
      groupCounts,
      activeBranches,
      narrowingCondition,
      relaxationSuggestions,
    }
  },

  recentRecommendations: {} as Record<string, FinderRecommendations>,

  async getFinderRecommendationsById(id: string): Promise<FinderRecommendations> {
    const found = this.recentRecommendations[id]
    if (found) return found

    // Fallback session when navigated across SSR/client boundary
    const fallback = await this.submitFinderAnswers({})
    fallback.id = id
    fallback.isFallback = true
    this.recentRecommendations[id] = fallback
    return fallback
  },

  async submitFinderAnswers(answers: Record<string, unknown>): Promise<FinderRecommendations> {
    const ans = normalizeFinderAnswers(answers)
    const specCatalog = allProducts.filter((p) => Boolean(p.hasSpecFilters && p.spec_filters))
    const matchedProducts = specCatalog.filter((p) => matchesFinderFilters(p, ans))
    const groupCounts = computeGroupCounts(matchedProducts)

    const recommendedProducts: FinderRecommendedProduct[] = matchedProducts.map((product) => {
      const sf = product.spec_filters!
      const reasonTags = buildReasonTags(product, ans)
      const groupLabel = GEAR_GROUP_LABELS[sf.group] || sf.group
      return {
        slotId: product.id,
        slotName: groupLabel,
        group: sf.group,
        product,
        reasons: reasonTags,
        reasonTags,
        reasonText: `Đạt tiêu chuẩn lọc nhóm ${groupLabel}: ${reasonTags.join(' • ')}.`,
      }
    })

    const relevantBundles = matchRelevantBundles(matchedProducts, ans)
    const userChoices = buildUserChoicesSummary(ans)

    // Summary metrics derived directly from matched products & constraints (no invented metrics)
    const weightValues = matchedProducts
      .map((p) => p.spec_filters?.weight_max_g ?? p.weightGrams)
      .filter((w): w is number => typeof w === 'number' && w > 0)
    const minWeight = weightValues.length > 0 ? Math.min(...weightValues) : 0
    const maxWeight = weightValues.length > 0 ? Math.max(...weightValues) : 0

    let totalEstimatedWeightFormatted = 'Không giới hạn'
    if (matchedProducts.length > 0 && weightValues.length > 0) {
      totalEstimatedWeightFormatted =
        minWeight === maxWeight
          ? minWeight >= 1000
            ? `${Number((minWeight / 1000).toFixed(2))} kg`
            : `${minWeight} g`
          : `${minWeight >= 1000 ? `${Number((minWeight / 1000).toFixed(1))}kg` : `${minWeight}g`} – ${maxWeight >= 1000 ? `${Number((maxWeight / 1000).toFixed(1))}kg` : `${maxWeight}g`}`
    } else if (WEIGHT_LIMITS[ans.max_item_weight]) {
      const lim = WEIGHT_LIMITS[ans.max_item_weight]
      totalEstimatedWeightFormatted = lim >= 1000 ? `≤ ${lim / 1000} kg/món` : `≤ ${lim} g/món`
    }

    const q6 = FINDER_QUESTIONS.find((q) => q.id === 'capacity')
    const backpackCapLabel = q6?.groups?.[0]?.options.find((o) => o.value === ans.capacity_backpack)?.label
    const hydrationCapLabel = q6?.groups?.[1]?.options.find((o) => o.value === ans.capacity_hydration)?.label
    const capParts: string[] = []
    if (hasAnyOrGroup(ans.gear_groups, ['backpack']) && ans.capacity_backpack !== 'b_any' && backpackCapLabel) {
      capParts.push(backpackCapLabel)
    }
    if (hasAnyOrGroup(ans.gear_groups, ['hydration']) && ans.capacity_hydration !== 'h_any' && hydrationCapLabel) {
      capParts.push(hydrationCapLabel)
    }
    const packVolume = capParts.length > 0 ? capParts.join(' • ') : 'Theo nhóm đã chọn'

    const weatherOpt = FINDER_QUESTIONS.find((q) => q.id === 'weather')?.options?.find((o) => o.value === ans.weather)?.label
    const waterOpt = FINDER_QUESTIONS.find((q) => q.id === 'water_need')?.options?.find((o) => o.value === ans.water_need)?.label
    const fitParts: string[] = []
    if (ans.weather !== 'any' && weatherOpt) fitParts.push(weatherOpt)
    if (ans.water_need !== 'any' && waterOpt) fitParts.push(waterOpt)
    const weatherFit = fitParts.length > 0 ? fitParts.join(' • ') : 'Mọi điều kiện thời tiết'

    let emptyHint: string | undefined
    let relaxationSuggestions: FinderRelaxationSuggestion[] = []
    let nearMatchProducts: FinderNearMatchProduct[] = []
    if (matchedProducts.length === 0) {
      relaxationSuggestions = computeRelaxationSuggestions(specCatalog, ans).suggestions
      nearMatchProducts = computeNearMatchProducts(specCatalog, ans)
      if (hasAnyOrGroup(ans.gear_groups, ['tent']) && ans.tent_occupancy === 'people_4') {
        emptyHint = 'Danh mục hiện có lều sức chứa tối đa 3 người. Bạn có thể chọn gợi ý điều chỉnh nhanh hoặc xem các mẫu lều gần nhất bên dưới.'
      } else if (hasAnyOrGroup(ans.gear_groups, ['sleeping_bag']) && ans.night_temperature === 'below_5') {
        emptyHint = 'Danh mục túi ngủ hiện tại có ngưỡng Comfort thấp nhất là 5°C. Bạn có thể chọn mức điều chỉnh nhanh hoặc xem các mẫu túi ngủ gần nhất bên dưới.'
      } else {
        emptyHint = 'Chưa có sản phẩm nào thỏa đồng thời tất cả điều kiện bạn đã chọn. Hãy chọn một gợi ý điều chỉnh nhanh hoặc tham khảo các sản phẩm gần nhất bên dưới.'
      }
    }

    const activeGroupNames =
      ans.gear_groups.length === 0 || ans.gear_groups.includes('any')
        ? ['Tất cả 10 nhóm trang bị']
        : ans.gear_groups.map((g) => GEAR_GROUP_LABELS[g] || g)

    const rationale =
      matchedProducts.length > 0
        ? `Hệ thống đã đối chiếu thông số kỹ thuật chuẩn hóa theo từng nhóm (${activeGroupNames.join(', ')}) và tìm thấy ${matchedProducts.length} sản phẩm phù hợp.`
        : emptyHint || 'Chưa tìm thấy sản phẩm khớp hoàn toàn với tổ hợp điều kiện hiện tại.'

    const id = `REC-${Math.random().toString(36).slice(2, 8).toUpperCase()}`

    const appliedAnswers: Record<string, string | string[]> = {
      gear_groups: ans.gear_groups,
      activity: ans.activity,
      weather: ans.weather,
      water_need: ans.water_need,
      max_item_weight: ans.max_item_weight,
      capacity_backpack: ans.capacity_backpack,
      capacity_hydration: ans.capacity_hydration,
      tent_occupancy: ans.tent_occupancy,
      night_temperature: ans.night_temperature,
      audience: ans.audience,
      max_item_price: ans.max_item_price,
    }

    const rec: FinderRecommendations = {
      id,
      isFallback: false,
      appliedAnswers,
      groupCounts,
      relaxationSuggestions,
      nearMatchProducts,
      summary: {
        packVolume,
        totalEstimatedWeightGrams: maxWeight,
        totalEstimatedWeightFormatted,
        weatherFit,
        rationale,
        matchedCount: matchedProducts.length,
        appliedGroups: activeGroupNames,
        emptyHint,
        userChoices,
      },
      products: recommendedProducts,
      bundles: relevantBundles,
    }

    this.recentRecommendations[id] = rec
    return rec
  },

  calculateCartTotals(items: CartItem[]): Cart {
    const subtotal = items.reduce((acc, it) => acc + it.price * it.quantity, 0)
    const itemCount = items.reduce((acc, it) => acc + it.quantity, 0)

    const bundleGroups = new Map<string, CartItem[]>()
    for (const it of items) {
      if (it.bundleId) {
        const grp = bundleGroups.get(it.bundleId) || []
        grp.push(it)
        bundleGroups.set(it.bundleId, grp)
      }
    }

    let bundleDiscount = 0
    for (const [bundleId, groupItems] of bundleGroups.entries()) {
      const groupSubtotal = groupItems.reduce((acc, it) => acc + it.price * it.quantity, 0)
      const explicitRate = groupItems.find((it) => typeof it.bundleDiscountRate === 'number')?.bundleDiscountRate
      const basePreset = PRESET_BUNDLES.find((b) => b.id === bundleId)
      const ratePercent =
        explicitRate !== undefined
          ? explicitRate
          : basePreset && !basePreset.isCustomizable
            ? basePreset.discountPercent ?? basePreset.discountPercentage
            : calculateBundleTierDiscount(groupItems.length)
      bundleDiscount += Math.round((groupSubtotal * ratePercent) / 100)
    }

    const settings = getOpsState().settings
    const netSubtotal = Math.max(0, subtotal - bundleDiscount)
    const isFreeShipping = netSubtotal >= settings.freeShippingThreshold
    const shipping = netSubtotal === 0 ? 0 : isFreeShipping ? 0 : settings.flatShippingFee
    const total = netSubtotal + shipping
    const vatAmount = Math.round((netSubtotal * settings.vatRate) / (1 + settings.vatRate))
    const amountForFreeShipping = Math.max(0, settings.freeShippingThreshold - netSubtotal)

    return {
      id: 'cart-session-active',
      items,
      subtotal,
      shipping,
      shippingFee: shipping,
      total,
      itemCount,
      bundleDiscount,
      freeShippingThreshold: settings.freeShippingThreshold,
      isFreeShipping,
      amountForFreeShipping,
      vatAmount,
    }
  },

  async getShippingOptions(subtotal: number): Promise<ShippingOption[]> {
    const settings = getOpsState().settings
    const isFree = subtotal >= settings.freeShippingThreshold
    return [
      {
        id: 'standard',
        name: 'Giao tiêu chuẩn (2–4 ngày)',
        description: 'Vận chuyển liên tỉnh toàn quốc 2 - 4 ngày làm việc',
        price: isFree ? 0 : settings.flatShippingFee,
        estimatedDelivery: '2 - 4 ngày làm việc',
      },
      {
        id: 'express',
        name: 'Giao nhanh 24h',
        description: 'Ưu tiên xử lý đóng gói và giao nhanh nội thành / liên tỉnh trọng điểm trong 24h',
        price: settings.expressShippingFee,
        estimatedDelivery: 'Nhận hàng trong 24 giờ',
      },
    ]
  },

  calculateCheckoutTotals(cart: Cart, shippingMethodId: 'standard' | 'express' = 'standard'): CheckoutTotals {
    const settings = getOpsState().settings
    const discountTotal = cart.bundleDiscount ?? 0
    const netSubtotal = Math.max(0, cart.subtotal - discountTotal)
    const isFree = netSubtotal >= settings.freeShippingThreshold
    const shippingFee =
      netSubtotal === 0
        ? 0
        : shippingMethodId === 'express'
          ? settings.expressShippingFee
          : isFree
            ? 0
            : settings.flatShippingFee
    const total = netSubtotal + shippingFee
    const vatAmount = Math.round((netSubtotal * settings.vatRate) / (1 + settings.vatRate))

    return {
      subtotal: cart.subtotal,
      discountTotal,
      shippingTotal: shippingFee,
      total,
      vatAmount,
    }
  },

  recentOrders: [] as Order[],

  async getOrder(id: string): Promise<Order | null> {
    const state = getOpsState()
    const found =
      state.orders.find((o) => o.id === id) ||
      this.recentOrders.find((o) => o.id === id)
    return found || null
  },

  async createOrder(orderData: Omit<Order, 'id' | 'createdAt' | 'status'>): Promise<Order> {
    const d = new Date()
    const randomCode = Math.random().toString(36).slice(2, 6).toUpperCase()
    const id = `PG-${d.getFullYear()}-${randomCode}`

    const newOrder: Order = {
      ...orderData,
      id,
      createdAt: d.toISOString(),
      status: 'pending',
      payment_status: orderData.payment_method === 'cod' ? 'awaiting_payment' : 'captured',
    }
    this.recentOrders.unshift(newOrder)
    const state = getOpsState()
    saveOpsState({
      ...state,
      orders: [newOrder, ...state.orders.filter((o) => o.id !== newOrder.id)],
    })
    return newOrder
  },

  // ───────────────────────────────────────────────────────────────────────────
  // Auth, Customer Profile & Orders (Zero Password Leakage)
  // ───────────────────────────────────────────────────────────────────────────
  async login(emailInput: string, passwordInput: string, requiredRole?: UserRole): Promise<SafeUserSession> {
    const email = (emailInput || '').trim().toLowerCase()
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      throw new Error('Vui lòng nhập địa chỉ email hợp lệ.')
    }
    if (!passwordInput) {
      throw new Error('Vui lòng nhập mật khẩu.')
    }

    const storedPassword = CREDENTIAL_VAULT.get(email)
    const state = getOpsState()
    const account = state.accounts.find((a) => a.email.toLowerCase() === email)

    if (!account || storedPassword !== passwordInput) {
      throw new Error('Email hoặc mật khẩu không chính xác.')
    }

    if (requiredRole === 'admin' && account.role !== 'admin') {
      throw new Error('Tài khoản khách hàng không có quyền truy cập hệ thống quản trị.')
    }
    if (requiredRole === 'customer' && account.role === 'admin') {
      throw new Error('Tài khoản quản trị vui lòng đăng nhập tại Cổng vận hành (/admin/login).')
    }

    const token = `pg_sess_${account.role}_${Math.random().toString(36).slice(2, 12)}`
    const safeSession = sanitizeUserToSession(account, token)
    ACTIVE_SESSIONS.set(token, safeSession)
    persistSafeSession(safeSession)
    return safeSession
  },

  async loginCustomer(email: string, password: string): Promise<SafeUserSession> {
    return this.login(email, password, 'customer')
  },

  async loginAdmin(email: string, password: string): Promise<SafeUserSession> {
    return this.login(email, password, 'admin')
  },

  async register(payload: RegisterCustomerPayload): Promise<SafeUserSession> {
    const fullName = (payload.fullName || '').trim()
    const email = (payload.email || '').trim().toLowerCase()
    const normalizedPhone = (payload.phone || '').replace(/[\s.-]/g, '')

    if (fullName.length < 2) {
      throw new Error('Vui lòng nhập họ và tên tối thiểu 2 ký tự.')
    }
    if (!email || !/\S+@\S+\.\S+/.test(email)) {
      throw new Error('Địa chỉ email không hợp lệ.')
    }
    if (!VN_PHONE_REGEX.test(normalizedPhone)) {
      throw new Error('Số điện thoại Việt Nam phải gồm 10 số bắt đầu bằng 03, 05, 07, 08, 09 hoặc +84.')
    }
    const pwErr = validateStrongPassword(payload.password)
    if (pwErr) {
      throw new Error(pwErr)
    }
    if (!payload.agreeTerms) {
      throw new Error('Quý khách cần đồng ý Điều khoản dịch vụ & Chính sách bảo vệ dữ liệu cá nhân theo NĐ 13/2023.')
    }

    const state = getOpsState()
    if (state.accounts.some((a) => a.email.toLowerCase() === email)) {
      throw new Error('Email này đã được đăng ký. Vui lòng đăng nhập hoặc sử dụng email khác.')
    }

    const newAccount: InternalAccountRecord = {
      id: `cust-${Math.random().toString(36).slice(2, 8)}`,
      email,
      fullName,
      phone: normalizedPhone,
      role: 'customer',
      createdAt: new Date().toISOString(),
    }

    // Store password ONLY in ephemeral in-memory CREDENTIAL_VAULT, NEVER in account/session/storage
    CREDENTIAL_VAULT.set(email, payload.password)
    saveOpsState({
      ...state,
      accounts: [...state.accounts, newAccount],
    })

    const token = `pg_sess_customer_${Math.random().toString(36).slice(2, 12)}`
    const safeSession = sanitizeUserToSession(newAccount, token)
    ACTIVE_SESSIONS.set(token, safeSession)
    persistSafeSession(safeSession)
    return safeSession
  },

  async registerCustomer(payload: RegisterCustomerPayload): Promise<SafeUserSession> {
    return this.register(payload)
  },

  async getSession(): Promise<SafeUserSession | null> {
    return readPersistedSafeSession()
  },

  async logout(sessionToken?: string): Promise<void> {
    if (sessionToken) {
      ACTIVE_SESSIONS.delete(sessionToken)
    }
    persistSafeSession(null)
  },

  async updateProfile(session: SafeUserSession, patch: UpdateProfilePayload): Promise<SafeUserSession> {
    const fullName = (patch.fullName || '').trim()
    const normalizedPhone = (patch.phone || '').replace(/[\s.-]/g, '')
    if (fullName.length < 2) {
      throw new Error('Họ và tên phải có tối thiểu 2 ký tự.')
    }
    if (!VN_PHONE_REGEX.test(normalizedPhone)) {
      throw new Error('Số điện thoại Việt Nam không hợp lệ.')
    }

    const state = getOpsState()
    const idx = state.accounts.findIndex(
      (a) => a.id === session.id || a.email.toLowerCase() === session.email.toLowerCase()
    )
    if (idx === -1) {
      throw new Error('Không tìm thấy hồ sơ tài khoản.')
    }

    const updatedAccount: InternalAccountRecord = {
      ...state.accounts[idx],
      fullName,
      phone: normalizedPhone,
      ...(patch.defaultAddress ? { defaultAddress: { ...patch.defaultAddress } } : {}),
    }

    const nextAccounts = [...state.accounts]
    nextAccounts[idx] = updatedAccount
    saveOpsState({ ...state, accounts: nextAccounts })

    const updatedSession = sanitizeUserToSession(updatedAccount, session.sessionToken)
    ACTIVE_SESSIONS.set(session.sessionToken, updatedSession)
    persistSafeSession(updatedSession)
    return updatedSession
  },

  async changePassword(session: SafeUserSession, currentPassword: string, newPassword: string): Promise<void> {
    const email = session.email.toLowerCase()
    const existing = CREDENTIAL_VAULT.get(email)
    if (!existing || existing !== currentPassword) {
      throw new Error('Mật khẩu hiện tại không chính xác.')
    }
    const pwErr = validateStrongPassword(newPassword)
    if (pwErr) {
      throw new Error(pwErr)
    }
    if (newPassword === currentPassword) {
      throw new Error('Mật khẩu mới phải khác mật khẩu hiện tại.')
    }
    CREDENTIAL_VAULT.set(email, newPassword)
  },

  async getCustomerOrders(customer: SafeUserSession | { id?: string; email: string }): Promise<Order[]> {
    const state = getOpsState()
    const emailLower = (customer.email || '').trim().toLowerCase()
    return state.orders
      .filter(
        (o) =>
          (customer.id && o.customer.customerId === customer.id) ||
          o.customer.email.toLowerCase() === emailLower
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  },

  async cancelCustomerOrder(orderId: string, customer: SafeUserSession): Promise<Order> {
    const state = getOpsState()
    const idx = state.orders.findIndex((o) => o.id === orderId)
    if (idx === -1) {
      throw new Error('Không tìm thấy đơn hàng.')
    }
    const target = state.orders[idx]
    const ownsOrder =
      target.customer.customerId === customer.id ||
      target.customer.email.toLowerCase() === customer.email.toLowerCase()
    if (!ownsOrder) {
      throw new Error('FORBIDDEN: Bạn không có quyền thao tác trên đơn hàng này.')
    }
    if (target.status !== 'pending') {
      throw new Error('Chỉ có thể hủy đơn hàng khi đang ở trạng thái Chờ xác nhận.')
    }

    const updated: Order = { ...target, status: 'cancelled' }
    const nextOrders = [...state.orders]
    nextOrders[idx] = updated
    saveOpsState({ ...state, orders: nextOrders })
    return updated
  },

  // ───────────────────────────────────────────────────────────────────────────
  // Admin Operational APIs (Strict RBAC Enforced)
  // ───────────────────────────────────────────────────────────────────────────
  async getAdminDashboardMetrics(actorSession?: SafeUserSession | null): Promise<AdminDashboardMetrics> {
    requireAdminSession(actorSession)
    const state = getOpsState()
    const activeOrders = state.orders.filter((o) => o.status !== 'cancelled')
    const netRevenue = activeOrders.reduce((acc, o) => acc + o.total, 0)
    const totalOrders = state.orders.length
    const pendingOrdersCount = state.orders.filter((o) => o.status === 'pending').length
    const confirmedOrdersCount = state.orders.filter((o) => o.status === 'confirmed').length
    const shippingOrdersCount = state.orders.filter((o) => o.status === 'shipping').length
    const completedOrdersCount = state.orders.filter((o) => o.status === 'completed').length
    const aov = activeOrders.length > 0 ? Math.round(netRevenue / activeOrders.length) : 0
    const finderCompletionRate =
      state.finderStarts > 0 ? Math.round((state.finderCompletions / state.finderStarts) * 100) : 0

    // Real product & revenue breakdown by activity
    const effCatalog = getEffectiveCatalog()
    const activityLabels: Record<'trekking' | 'hiking' | 'camping', string> = {
      trekking: 'Trekking',
      hiking: 'Hiking',
      camping: 'Camping',
    }
    const activityRevenueMap: Record<'trekking' | 'hiking' | 'camping', number> = {
      trekking: 0,
      hiking: 0,
      camping: 0,
    }

    for (const order of activeOrders) {
      for (const item of order.items) {
        const prod = effCatalog.find((p) => p.id === item.productId || p.sku === item.sku || p.name === item.title)
        const acts = prod?.activities || []
        const key: 'trekking' | 'hiking' | 'camping' = acts.includes('trekking')
          ? 'trekking'
          : acts.includes('camping')
            ? 'camping'
            : 'hiking'
        activityRevenueMap[key] += item.unit_price * item.quantity
      }
    }

    const totalActRevenue = Object.values(activityRevenueMap).reduce((a, b) => a + b, 0) || 1
    const activityBreakdown = (['trekking', 'hiking', 'camping'] as const).map((act) => ({
      activity: act,
      label: activityLabels[act],
      productCount: filterProductsByCollection(effCatalog, act).length,
      revenue: activityRevenueMap[act],
      sharePercent: Math.round((activityRevenueMap[act] / totalActRevenue) * 100),
    }))

    const lowStockProducts = effCatalog
      .filter((p) => p.stock <= 10 || p.stockStatus === 'outofstock' || p.stockStatus === 'lowstock')
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 8)

    const recentOrders = [...state.orders]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)

    return {
      netRevenue,
      totalOrders,
      pendingOrdersCount,
      confirmedOrdersCount,
      shippingOrdersCount,
      completedOrdersCount,
      aov,
      finderCompletionRate,
      activityBreakdown,
      lowStockProducts,
      recentOrders,
    }
  },

  async getAdminOrders(
    params?: { status?: OrderStatus | 'all'; search?: string },
    actorSession?: SafeUserSession | null
  ): Promise<Order[]> {
    requireAdminSession(actorSession)
    const state = getOpsState()
    let list = [...state.orders].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    if (params?.status && params.status !== 'all') {
      list = list.filter((o) => o.status === params.status)
    }
    if (params?.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase()
      list = list.filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          o.customer.phone.toLowerCase().includes(q) ||
          o.customer.first_name.toLowerCase().includes(q) ||
          o.customer.email.toLowerCase().includes(q)
      )
    }
    return list
  },

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    actorSession?: SafeUserSession | null
  ): Promise<Order> {
    requireAdminSession(actorSession)
    const state = getOpsState()
    const idx = state.orders.findIndex((o) => o.id === orderId)
    if (idx === -1) {
      throw new Error('Không tìm thấy đơn hàng.')
    }
    const updated: Order = { ...state.orders[idx], status }
    const nextOrders = [...state.orders]
    nextOrders[idx] = updated
    saveOpsState({ ...state, orders: nextOrders })
    return updated
  },

  async getAdminProducts(
    params?: {
      search?: string
      source?: 'all' | 'decathlon' | 'fanfan'
      specGroup?: string
      stockFilter?: 'all' | 'instock' | 'lowstock' | 'outofstock' | 'hidden'
      page?: number
      limit?: number
    },
    actorSession?: SafeUserSession | null
  ): Promise<{ products: Product[]; count: number; totalPages: number }> {
    requireAdminSession(actorSession)
    let list = getEffectiveCatalog()

    if (params?.source && params.source !== 'all') {
      list = list.filter((p) => p.source === params.source)
    }
    if (params?.specGroup && params.specGroup !== 'all') {
      if (params.specGroup === 'untagged') {
        list = list.filter((p) => !p.hasSpecFilters)
      } else {
        list = list.filter((p) => p.spec_filters?.group === params.specGroup)
      }
    }
    if (params?.stockFilter && params.stockFilter !== 'all') {
      if (params.stockFilter === 'outofstock') list = list.filter((p) => p.stock <= 0)
      else if (params.stockFilter === 'lowstock') list = list.filter((p) => p.stock > 0 && p.stock < 10)
      else if (params.stockFilter === 'instock') list = list.filter((p) => p.stock >= 10)
      else if (params.stockFilter === 'hidden') list = list.filter((p) => Boolean(p.isHidden))
    }
    if (params?.search && params.search.trim()) {
      const q = params.search.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      list = list.filter((p) => {
        const hay = `${p.name} ${p.sku} ${p.rawSku || ''} ${p.brand}`
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
        return hay.includes(q)
      })
    }

    const count = list.length
    const limit = params?.limit && params.limit > 0 ? params.limit : 20
    const totalPages = Math.ceil(count / limit) || 1
    const page = Math.min(Math.max(1, params?.page || 1), totalPages)
    const paginated = list.slice((page - 1) * limit, page * limit)
    return { products: paginated, count, totalPages }
  },

  async updateProductInventory(
    productId: string,
    patch: AdminProductUpdatePayload,
    actorSession?: SafeUserSession | null
  ): Promise<Product> {
    requireAdminSession(actorSession)
    const base = allProducts.find((p) => p.id === productId)
    if (!base) {
      throw new Error('Không tìm thấy sản phẩm trong danh mục.')
    }
    const state = getOpsState()
    const prevOverride = state.productOverrides[productId] || {}
    const nextOverride: AdminProductUpdatePayload = {
      ...prevOverride,
      ...(patch.price !== undefined ? { price: Math.max(1000, Math.round(patch.price)) } : {}),
      ...(patch.stock !== undefined ? { stock: Math.max(0, Math.floor(patch.stock)) } : {}),
      ...(patch.isHidden !== undefined ? { isHidden: patch.isHidden } : {}),
    }
    saveOpsState({
      ...state,
      productOverrides: {
        ...state.productOverrides,
        [productId]: nextOverride,
      },
    })
    return getEffectiveProduct(base)
  },

  async getAdminBundles(actorSession?: SafeUserSession | null): Promise<Bundle[]> {
    requireAdminSession(actorSession)
    return PRESET_BUNDLES.map(getEffectiveBundle)
  },

  async toggleBundleStatus(
    bundleId: string,
    actorSession?: SafeUserSession | null
  ): Promise<Bundle> {
    requireAdminSession(actorSession)
    const base = PRESET_BUNDLES.find((b) => b.id === bundleId || b.handle === bundleId)
    if (!base) {
      throw new Error('Không tìm thấy gói Smart Bundle.')
    }
    const state = getOpsState()
    const currentEffective = getEffectiveBundle(base)
    const nextAvailable = !currentEffective.isAvailable
    saveOpsState({
      ...state,
      bundleOverrides: {
        ...state.bundleOverrides,
        [base.id]: {
          ...state.bundleOverrides[base.id],
          isAvailable: nextAvailable,
        },
      },
    })
    return getEffectiveBundle(base)
  },

  async updateBundleConfig(
    bundleId: string,
    patch: AdminBundleUpdatePayload,
    actorSession?: SafeUserSession | null
  ): Promise<Bundle> {
    requireAdminSession(actorSession)
    const base = PRESET_BUNDLES.find((b) => b.id === bundleId || b.handle === bundleId)
    if (!base) {
      throw new Error('Không tìm thấy gói Smart Bundle.')
    }
    const state = getOpsState()
    saveOpsState({
      ...state,
      bundleOverrides: {
        ...state.bundleOverrides,
        [base.id]: {
          ...state.bundleOverrides[base.id],
          ...patch,
        },
      },
    })
    return getEffectiveBundle(base)
  },

  async getAdminCustomers(actorSession?: SafeUserSession | null): Promise<AdminCustomerRecord[]> {
    requireAdminSession(actorSession)
    const state = getOpsState()
    const customers = state.accounts.filter((a) => a.role === 'customer')
    return customers.map((c) => {
      const custOrders = state.orders.filter(
        (o) =>
          o.customer.customerId === c.id ||
          o.customer.email.toLowerCase() === c.email.toLowerCase()
      )
      const validOrders = custOrders.filter((o) => o.status !== 'cancelled')
      return {
        id: c.id,
        email: c.email,
        fullName: c.fullName,
        phone: c.phone,
        createdAt: c.createdAt,
        orderCount: custOrders.length,
        totalSpent: validOrders.reduce((acc, o) => acc + o.total, 0),
        defaultAddress: c.defaultAddress,
      }
    })
  },

  async getSiteSettings(): Promise<SiteOperationalSettings> {
    return getOpsState().settings
  },

  async updateSiteSettings(
    patch: Partial<SiteOperationalSettings>,
    actorSession?: SafeUserSession | null
  ): Promise<SiteOperationalSettings> {
    requireAdminSession(actorSession)
    const state = getOpsState()
    const nextSettings: SiteOperationalSettings = {
      ...state.settings,
      ...patch,
    }
    saveOpsState({ ...state, settings: nextSettings })
    return nextSettings
  },
}
