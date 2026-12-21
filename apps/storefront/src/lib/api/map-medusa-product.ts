import type { GearGroup, Product, ProductVariant, SpecFilters } from "@/types/storefront"

const PLACEHOLDER = "/images/placeholder.svg"

const GROUP_CATEGORY: Record<GearGroup, { id: string; name: string }> = {
  backpack: { id: "backpack", name: "Balo" },
  footwear: { id: "footwear", name: "Giày" },
  clothing: { id: "clothing", name: "Quần áo" },
  wearable_accessory: { id: "wearable_accessory", name: "Phụ kiện đeo" },
  tent: { id: "tent", name: "Lều" },
  sleeping_bag: { id: "sleeping_bag", name: "Túi ngủ" },
  pole: { id: "pole", name: "Gậy" },
  lighting: { id: "lighting", name: "Đèn" },
  hydration: { id: "hydration", name: "Nước" },
  accessory: { id: "accessory", name: "Phụ kiện" },
}

const GEAR_GROUPS = new Set<string>(Object.keys(GROUP_CATEGORY))

type MedusaOptionValue = {
  value?: string | null
  option?: { title?: string | null } | null
}

type MedusaVariant = {
  id: string
  title?: string | null
  sku?: string | null
  inventory_quantity?: number | null
  calculated_price?: { calculated_amount?: number | null } | null
  options?: MedusaOptionValue[] | null
}

export type MedusaCatalogProduct = {
  id: string
  title?: string | null
  handle?: string | null
  description?: string | null
  thumbnail?: string | null
  weight?: number | null
  metadata?: Record<string, unknown> | null
  images?: { url?: string | null }[] | null
  variants?: MedusaVariant[] | null
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
}

function optionValue(variant: MedusaVariant, title: string): string | undefined {
  const match = (variant.options || []).find(
    (option) => (option.option?.title || "").trim().toLowerCase() === title
  )
  const value = asString(match?.value)
  return value || undefined
}

function stockStatus(stock: number): Product["stockStatus"] {
  if (stock <= 0) return "outofstock"
  if (stock < 10) return "lowstock"
  return "instock"
}

export function mapMedusaProduct(product: MedusaCatalogProduct): Product | null {
  const metadata = product.metadata || {}
  if (metadata.kind === "combo") return null
  const gearGroup = asString(metadata.gear_group)
  if (!gearGroup || !GEAR_GROUPS.has(gearGroup)) return null

  const group = gearGroup as GearGroup
  const catalogId = asString(metadata.catalog_id) || product.id
  const handle = asString(product.handle) || catalogId
  const specFilters =
    metadata.spec_filters && typeof metadata.spec_filters === "object"
      ? (metadata.spec_filters as SpecFilters)
      : undefined
  const hasSpecFilters = metadata.has_spec_filters === true && Boolean(specFilters?.group)

  const images = (product.images || [])
    .map((image) => asString(image.url))
    .filter((url): url is string => Boolean(url))
  const thumbnail = asString(product.thumbnail) || images[0] || PLACEHOLDER
  if (images.length === 0) images.push(thumbnail)

  const variants: ProductVariant[] = []
  for (const variant of product.variants || []) {
    const amount = variant.calculated_price?.calculated_amount
    if (typeof amount !== "number" || !Number.isFinite(amount)) continue
    const size = optionValue(variant, "kích thước")
    const color = optionValue(variant, "màu")
    const stock = typeof variant.inventory_quantity === "number" ? variant.inventory_quantity : 0
    variants.push({
      id: variant.id,
      sku: asString(variant.sku) || catalogId,
      title: [size, color].filter(Boolean).join(" / ") || asString(variant.title) || "Mặc định",
      size: size || null,
      color: color || null,
      price: amount,
      regularPrice: amount,
      stock,
      image: thumbnail,
    })
  }

  if (variants.length === 0) return null

  const price = Math.min(...variants.map((variant) => variant.price))
  const stock = variants.reduce((sum, variant) => sum + variant.stock, 0)
  const activities = asStringList(metadata.activities)
  const primaryActivity =
    activities.find((activity) => ["trekking", "hiking", "camping"].includes(activity.toLowerCase())) ||
    activities[0]
  const source = asString(metadata.source)
  const sizes = [...new Set(variants.map((variant) => variant.size).filter((size): size is string => Boolean(size)))]
  const colors = [...new Set(variants.map((variant) => variant.color).filter((color): color is string => Boolean(color)))]
  const weightGrams =
    typeof product.weight === "number" && product.weight > 0
      ? product.weight
      : typeof specFilters?.weight_max_g === "number"
        ? specFilters.weight_max_g
        : 0

  return {
    id: catalogId,
    medusaId: product.id,
    sku: variants[0].sku,
    handle,
    slug: handle,
    name: asString(product.title) || catalogId,
    title: asString(product.title) || catalogId,
    brand: asString(metadata.brand) || "Peakgear",
    category: GROUP_CATEGORY[group],
    ...(primaryActivity ? { activity: primaryActivity } : {}),
    activities,
    price,
    regularPrice: price,
    discountPercentage: 0,
    onSale: false,
    stock,
    stockStatus: stockStatus(stock),
    weightGrams,
    color: colors[0],
    sizes,
    images,
    thumbnail,
    description: asString(product.description) || asString(product.title) || "",
    tags: activities,
    variants,
    ...(source === "decathlon" || source === "fanfan" ? { source } : {}),
    ...(hasSpecFilters ? { hasSpecFilters: true, spec_filters: specFilters } : {}),
  }
}
