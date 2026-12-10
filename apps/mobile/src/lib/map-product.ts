import type { CatalogProduct, CatalogVariant, GearGroup, SpecFilters } from "@/lib/types"

const GROUP_CATEGORY: Record<GearGroup, string> = {
  backpack: "Balo",
  footwear: "Giày",
  clothing: "Quần áo",
  wearable_accessory: "Phụ kiện đeo",
  tent: "Lều",
  sleeping_bag: "Túi ngủ",
  pole: "Gậy",
  lighting: "Đèn",
  hydration: "Nước",
  accessory: "Phụ kiện",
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
  calculated_price?: { calculated_amount?: number | string | null } | null
  options?: MedusaOptionValue[] | null
}

export type MedusaCatalogProduct = {
  id: string
  title?: string | null
  handle?: string | null
  description?: string | null
  thumbnail?: string | null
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

function amount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  return null
}

function optionValue(variant: MedusaVariant, title: string): string | null {
  const match = (variant.options || []).find(
    (option) => (option.option?.title || "").trim().toLowerCase() === title
  )
  return asString(match?.value)
}

function readSpec(metadata: Record<string, unknown>): SpecFilters | null {
  if (metadata.has_spec_filters !== true) return null
  const raw = metadata.spec_filters
  if (!raw || typeof raw !== "object") return null
  const group = asString((raw as { group?: unknown }).group)
  if (!group || !GEAR_GROUPS.has(group)) return null
  return raw as SpecFilters
}

export function mapMedusaProduct(product: MedusaCatalogProduct): CatalogProduct | null {
  const metadata = product.metadata || {}
  if (metadata.kind === "combo") return null
  const gearGroup = asString(metadata.gear_group)
  if (!gearGroup || !GEAR_GROUPS.has(gearGroup)) return null

  const group = gearGroup as GearGroup
  const catalogId = asString(metadata.catalog_id) || product.id
  const handle = asString(product.handle) || catalogId
  const images = (product.images || [])
    .map((image) => asString(image.url))
    .filter((url): url is string => Boolean(url))
  const thumbnail = asString(product.thumbnail) || images[0] || ""
  if (thumbnail && images.length === 0) images.push(thumbnail)

  const variants: CatalogVariant[] = []
  for (const variant of product.variants || []) {
    const price = amount(variant.calculated_price?.calculated_amount)
    if (price == null) continue
    const size = optionValue(variant, "kích thước")
    const color = optionValue(variant, "màu")
    variants.push({
      id: variant.id,
      sku: asString(variant.sku) || catalogId,
      title: [size, color].filter(Boolean).join(" / ") || asString(variant.title) || "Mặc định",
      size,
      color,
      price,
      stock: typeof variant.inventory_quantity === "number" ? variant.inventory_quantity : 0,
    })
  }

  if (variants.length === 0) return null

  const price = Math.min(...variants.map((variant) => variant.price))
  const stock = variants.reduce((sum, variant) => sum + variant.stock, 0)
  const activities = asStringList(metadata.activities)
  const activity =
    activities.find((item) => ["trekking", "hiking", "camping"].includes(item.toLowerCase())) ||
    activities[0] ||
    null

  return {
    id: product.id,
    medusaId: product.id,
    catalogId,
    handle,
    name: asString(product.title) || catalogId,
    brand: asString(metadata.brand) || "Peakgear",
    gearGroup: group,
    categoryName: GROUP_CATEGORY[group],
    activity,
    activities,
    price,
    stock,
    description: asString(product.description) || asString(product.title) || "",
    thumbnail,
    images,
    variants,
    specFilters: readSpec(metadata),
  }
}

export function sellableVariantId(product: CatalogProduct): string | null {
  const exact = product.variants.find((variant) => variant.price === product.price && variant.stock > 0)
  if (exact) return exact.id
  const available = product.variants.find((variant) => variant.stock > 0)
  return available?.id || null
}

export function finderVariantId(product: CatalogProduct): string | null {
  const match = product.variants.find((variant) => variant.price === product.price && variant.stock > 0)
  return match?.id || null
}
