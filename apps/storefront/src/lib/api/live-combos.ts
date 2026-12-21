import type { Bundle, BundleCategoryGroup, BundleComponent } from "@/types/storefront"
import { getVietnamRegionId } from "./live-catalog"
import { applyReviewSummaries, listReviewSummaries } from "@/lib/medusa-reviews"
import { sdk } from "./sdk"

const PLACEHOLDER = "/images/placeholder.svg"
const INDEX_PAGE_SIZE = 100
const DETAIL_PAGE_SIZE = 50
const PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "subtitle",
  "description",
  "thumbnail",
  "weight",
  "metadata",
  "*variants",
  "*variants.calculated_price",
  "+variants.inventory_quantity",
].join(",")

const GEAR_CATEGORY: Record<string, BundleCategoryGroup> = {
  backpack: "pack",
  footwear: "pack",
  clothing: "pack",
  wearable_accessory: "pack",
  tent: "shelter",
  sleeping_bag: "sleep",
  pole: "safety",
  lighting: "safety",
  hydration: "cook",
  accessory: "safety",
}

type RawVariant = {
  id: string
  title?: string | null
  inventory_quantity?: number | null
  calculated_price?: { calculated_amount?: number | string | null } | null
}

type RawProduct = {
  id: string
  title?: string | null
  handle?: string | null
  subtitle?: string | null
  description?: string | null
  thumbnail?: string | null
  weight?: number | null
  metadata?: Record<string, unknown> | null
  variants?: RawVariant[] | null
}

type ComponentMeta = {
  product_id: string
  variant_id: string
  quantity: number
  catalog_id?: string
  category_group?: BundleCategoryGroup
}

let comboPromise: Promise<Bundle[]> | null = null

function amount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  return null
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : ""
}

function categoryGroup(value: unknown): BundleCategoryGroup | undefined {
  return value === "pack" || value === "shelter" || value === "sleep" || value === "cook" || value === "safety"
    ? value
    : undefined
}

function readComponents(metadata: Record<string, unknown> | null | undefined): ComponentMeta[] {
  const raw = metadata?.components
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const row = item as Record<string, unknown>
    const productId = text(row.product_id)
    const variantId = text(row.variant_id)
    const quantity = amount(row.quantity)
    if (!productId || !variantId || quantity == null || quantity < 1) return []
    return [{
      product_id: productId,
      variant_id: variantId,
      quantity,
      catalog_id: text(row.catalog_id) || undefined,
      category_group: categoryGroup(row.category_group),
    }]
  })
}

function mapBundle(product: RawProduct, byId: Map<string, RawProduct>): Bundle | null {
  const metadata = product.metadata || {}
  if (metadata.kind !== "combo") return null
  const activity = metadata.activity
  if (activity !== "hiking" && activity !== "trekking" && activity !== "camping") return null
  const variant = product.variants?.[0]
  const price = amount(variant?.calculated_price?.calculated_amount)
  if (!variant?.id || price == null || !product.handle) return null

  const components: BundleComponent[] = []
  for (const component of readComponents(metadata)) {
    const source = byId.get(component.product_id)
    const sourceVariant = source?.variants?.find((item) => item.id === component.variant_id) || source?.variants?.[0]
    const componentPrice = amount(sourceVariant?.calculated_price?.calculated_amount) ?? 0
    const weight = typeof source?.weight === "number" && source.weight > 0 ? Math.round(source.weight) : undefined
    const gearGroup = text(source?.metadata?.gear_group)
    const image = source?.thumbnail || PLACEHOLDER
    components.push({
      productId: component.catalog_id || component.product_id,
      name: source?.title || "Sản phẩm",
      title: source?.title || "Sản phẩm",
      image,
      thumbnail: image,
      price: componentPrice,
      originalPrice: componentPrice,
      weightGrams: weight,
      weightFormatted: weight ? `${weight}g` : undefined,
      required: true,
      quantity: component.quantity,
      categoryGroup: component.category_group || GEAR_CATEGORY[gearGroup],
    })
  }
  if (components.length < 2) return null

  const originalPrice = components.reduce((sum, component) => sum + component.price * component.quantity, 0)
  const savings = Math.max(0, originalPrice - price)
  const discountPercentage = originalPrice > 0 ? Math.round((savings / originalPrice) * 100) : 0
  const totalWeightGrams = components.reduce(
    (sum, component) => sum + (component.weightGrams || 0) * component.quantity,
    0
  )
  const stock = variant.inventory_quantity
  const image = product.thumbnail || components[0]?.thumbnail || PLACEHOLDER

  return {
    id: product.id,
    variantId: variant.id,
    handle: product.handle,
    title: product.title || product.handle,
    subtitle: product.subtitle || "",
    description: product.description || product.title || "",
    useCase: text(metadata.use_case),
    activity,
    image,
    price,
    bundlePrice: price,
    originalPrice,
    savings,
    savingsAmount: savings,
    discountPercentage,
    discountPercent: discountPercentage,
    totalWeightGrams,
    totalWeightFormatted: totalWeightGrams > 1000
      ? `${(totalWeightGrams / 1000).toFixed(1)}kg`
      : `${totalWeightGrams}g`,
    isCustomizable: false,
    isAvailable: stock == null || stock > 0,
    isPopular: product.handle === "goi-trekking-cuoi-tuan",
    components,
  }
}

async function listProducts(query: {
  fields: string
  limit: number
  offset?: number
  region_id?: string
  id?: string[]
}): Promise<{ products: RawProduct[]; count: number }> {
  const page = await sdk.store.product.list(query)
  return {
    products: (page.products || []) as RawProduct[],
    count: typeof page.count === "number" ? page.count : (page.products || []).length,
  }
}

async function fetchCombos(): Promise<Bundle[]> {
  const indexed: RawProduct[] = []
  let offset = 0
  let count = Number.POSITIVE_INFINITY

  while (offset < count) {
    const page = await listProducts({
      limit: INDEX_PAGE_SIZE,
      offset,
      fields: "id,metadata",
    })
    if (page.products.length === 0) break
    indexed.push(...page.products)
    count = page.count
    offset += page.products.length
  }

  const combos = indexed.filter((product) => product.metadata?.kind === "combo" && product.id)
  const ids = new Set<string>()
  for (const combo of combos) {
    ids.add(combo.id)
    for (const component of readComponents(combo.metadata)) ids.add(component.product_id)
  }
  if (ids.size === 0) return []

  const regionId = await getVietnamRegionId()
  const detailed: RawProduct[] = []
  const idList = [...ids]
  for (let start = 0; start < idList.length; start += DETAIL_PAGE_SIZE) {
    const page = await listProducts({
      id: idList.slice(start, start + DETAIL_PAGE_SIZE),
      limit: DETAIL_PAGE_SIZE,
      region_id: regionId,
      fields: PRODUCT_FIELDS,
    })
    detailed.push(...page.products)
  }

  const byId = new Map(detailed.map((product) => [product.id, product]))
  return combos.flatMap((combo) => {
    const product = byId.get(combo.id)
    if (!product) return []
    const bundle = mapBundle(product, byId)
    return bundle ? [bundle] : []
  })
}

function loadCombos(): Promise<Bundle[]> {
  if (!comboPromise) {
    comboPromise = fetchCombos().catch((error) => {
      comboPromise = null
      throw error
    })
  }
  return comboPromise
}

async function combosWithRatings() {
  const [bundles, summaries] = await Promise.all([
    loadCombos(),
    listReviewSummaries().catch(() => []),
  ])
  return applyReviewSummaries(bundles, summaries, (bundle) => bundle.id)
}

export const liveCombos = {
  async getBundles(activity?: string): Promise<Bundle[]> {
    const bundles = await combosWithRatings()
    if (!activity || activity === "all") return bundles
    return bundles.filter((bundle) => bundle.activity === activity)
  },

  async getBundleByHandle(handle: string): Promise<Bundle | null> {
    const bundles = await combosWithRatings()
    return bundles.find((bundle) => bundle.handle === handle) || null
  },

  async getBundlesForProduct(productId: string): Promise<Bundle[]> {
    const bundles = await combosWithRatings()
    return bundles.filter((bundle) => bundle.components.some((component) => component.productId === productId))
  },
}
