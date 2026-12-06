import type { Combo, ComboActivity, ComboComponent } from "@/lib/types"

const GEAR_CATEGORY: Record<string, string> = {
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
  inventory_quantity?: number | null
  calculated_price?: { calculated_amount?: number | string | null } | null
}

export type RawComboProduct = {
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
  category_group?: string
}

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

function categoryGroup(value: unknown): string | undefined {
  return value === "pack" || value === "shelter" || value === "sleep" || value === "cook" || value === "safety"
    ? value
    : undefined
}

function readComponents(metadata: Record<string, unknown> | null | undefined): ComponentMeta[] {
  const raw = metadata?.components
  if (!Array.isArray(raw)) return []
  const rows: ComponentMeta[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const row = item as Record<string, unknown>
    const productId = text(row.product_id)
    const variantId = text(row.variant_id)
    const quantity = amount(row.quantity)
    if (!productId || !variantId || quantity == null || quantity < 1) continue
    rows.push({
      product_id: productId,
      variant_id: variantId,
      quantity,
      catalog_id: text(row.catalog_id) || undefined,
      category_group: categoryGroup(row.category_group),
    })
  }
  return rows
}

export function isComboIndex(product: { id?: string; metadata?: Record<string, unknown> | null }): boolean {
  return Boolean(product.id && product.metadata?.kind === "combo")
}

export function mapCombo(product: RawComboProduct, byId: Map<string, RawComboProduct>): Combo | null {
  const metadata = product.metadata || {}
  if (metadata.kind !== "combo") return null
  const activity = metadata.activity
  if (activity !== "hiking" && activity !== "trekking" && activity !== "camping") return null
  const variant = product.variants?.[0]
  const price = amount(variant?.calculated_price?.calculated_amount)
  if (!variant?.id || price == null || !product.handle) return null

  const components: ComboComponent[] = []
  for (const component of readComponents(metadata)) {
    const source = byId.get(component.product_id)
    const sourceVariant =
      source?.variants?.find((item) => item.id === component.variant_id) || source?.variants?.[0]
    const componentPrice = amount(sourceVariant?.calculated_price?.calculated_amount) ?? 0
    const gearGroup = text(source?.metadata?.gear_group)
    const image = source?.thumbnail || product.thumbnail || ""
    components.push({
      productId: component.catalog_id || component.product_id,
      name: source?.title || "Sản phẩm",
      image,
      price: componentPrice,
      quantity: component.quantity,
      categoryGroup: component.category_group || GEAR_CATEGORY[gearGroup],
    })
  }
  if (components.length < 2) return null

  const originalPrice = components.reduce((sum, component) => sum + component.price * component.quantity, 0)
  const savings = Math.max(0, originalPrice - price)
  const discountPercentage = originalPrice > 0 ? Math.round((savings / originalPrice) * 100) : 0
  const stock = variant.inventory_quantity

  return {
    id: product.id,
    variantId: variant.id,
    handle: product.handle,
    title: product.title || product.handle,
    subtitle: text(product.subtitle),
    description: product.description || product.title || "",
    activity: activity as ComboActivity,
    image: product.thumbnail || components[0]?.image || "",
    price,
    originalPrice,
    savings,
    discountPercentage,
    isAvailable: stock == null || stock > 0,
    components,
  }
}
