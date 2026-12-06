import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  integerAmount,
  isComboMetadata,
  readComboActivity,
  readComboComponents,
  readComboUseCase,
  readVndPrice,
  sellableSets,
  type ComboActivity,
  type ComboComponentMeta,
} from "./combo"

type GraphQuery = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { take: number; skip: number }
  }) => Promise<{ data: Record<string, unknown>[] }>
}

type PriceRow = {
  amount?: unknown
  currency_code?: string | null
  price_rules?: unknown[] | null
}

type InventoryLink = {
  inventory_item_id?: string
  inventory_item?: { id?: string }
  required_quantity?: unknown
}

type VariantRow = {
  id?: string
  title?: string | null
  sku?: string | null
  inventory_items?: InventoryLink[] | null
  price_set?: { prices?: PriceRow[] | null } | null
  prices?: PriceRow[] | null
}

type ProductRow = {
  id?: string
  title?: string | null
  handle?: string | null
  subtitle?: string | null
  description?: string | null
  thumbnail?: string | null
  status?: string | null
  metadata?: Record<string, unknown> | null
  variants?: VariantRow[] | null
}

export type ComboComponentView = ComboComponentMeta & {
  product_title: string
  variant_title: string
  available: number
}

export type ComboView = {
  id: string
  title: string
  handle: string
  subtitle: string
  description: string
  thumbnail: string | null
  status: string
  activity: ComboActivity
  use_case: string
  price: number
  variant_id: string
  component_count: number
  available_quantity: number
  components: ComboComponentView[]
}

export type CatalogOption = {
  id: string
  title: string
  thumbnail: string | null
  variants: { id: string; title: string }[]
}

const PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "subtitle",
  "description",
  "thumbnail",
  "status",
  "metadata",
  "variants.id",
  "variants.title",
  "variants.sku",
  "variants.inventory_items.inventory_item_id",
  "variants.inventory_items.required_quantity",
  "variants.price_set.prices.amount",
  "variants.price_set.prices.currency_code",
  "variants.price_set.prices.price_rules.id",
]

function queryOf(container: MedusaContainer) {
  return container.resolve(ContainerRegistrationKeys.QUERY) as GraphQuery
}

async function listProducts(query: GraphQuery, fields: string[]) {
  const products: ProductRow[] = []
  for (let skip = 0; skip < 5000; skip += 100) {
    const { data } = await query.graph({
      entity: "product",
      fields,
      pagination: { take: 100, skip },
    })
    products.push(...(data as ProductRow[]))
    if (data.length < 100) break
  }
  return products
}

function linkItemId(link: InventoryLink): string | null {
  return link.inventory_item_id || link.inventory_item?.id || null
}

function levelAvailable(level: Record<string, unknown>): number {
  const available = integerAmount(level.available_quantity)
  if (available != null) return Math.max(0, available)
  const stocked = integerAmount(level.stocked_quantity) ?? 0
  const reserved = integerAmount(level.reserved_quantity) ?? 0
  return Math.max(0, stocked - reserved)
}

async function availableByItem(query: GraphQuery, itemIds: string[]) {
  const totals = new Map<string, number>()
  if (itemIds.length === 0) return totals
  const { data } = await query.graph({
    entity: "inventory_item",
    fields: [
      "id",
      "location_levels.available_quantity",
      "location_levels.stocked_quantity",
      "location_levels.reserved_quantity",
    ],
    filters: { id: itemIds },
  })
  for (const row of data) {
    const id = typeof row.id === "string" ? row.id : ""
    if (!id) continue
    const levels = Array.isArray(row.location_levels) ? row.location_levels : []
    const available = levels.reduce((sum, level) => {
      if (!level || typeof level !== "object") return sum
      return sum + levelAvailable(level as Record<string, unknown>)
    }, 0)
    totals.set(id, available)
  }
  return totals
}

function ownInventoryItemId(variant: VariantRow | undefined): string | null {
  const links = variant?.inventory_items || []
  const own = links.find((link) => (integerAmount(link.required_quantity) ?? 1) === 1) || links[0]
  return own ? linkItemId(own) : null
}

function toComboView(
  product: ProductRow,
  products: ProductRow[],
  stock: Map<string, number>
): ComboView | null {
  if (!product.id || !isComboMetadata(product.metadata)) return null
  const activity = readComboActivity(product.metadata)
  const variant = product.variants?.[0]
  const price = readVndPrice(variant?.price_set?.prices || variant?.prices)
  if (!activity || !variant?.id || price == null) return null

  const byId = new Map(products.filter((row) => row.id).map((row) => [row.id as string, row]))
  const components = readComboComponents(product.metadata).map((component) => {
    const source = byId.get(component.product_id)
    const sourceVariant = source?.variants?.find((item) => item.id === component.variant_id)
    const itemId = ownInventoryItemId(sourceVariant)
    const onHand = itemId ? stock.get(itemId) || 0 : 0
    return {
      ...component,
      product_title: source?.title || component.product_id,
      variant_title: sourceVariant?.title || component.variant_id,
      available: Math.floor(onHand / component.quantity),
    }
  })

  return {
    id: product.id,
    title: product.title || "",
    handle: product.handle || "",
    subtitle: product.subtitle || "",
    description: product.description || "",
    thumbnail: product.thumbnail || null,
    status: product.status || "draft",
    activity,
    use_case: readComboUseCase(product.metadata),
    price,
    variant_id: variant.id,
    component_count: components.length,
    available_quantity: sellableSets(
      components.map((component) => ({ quantity: 1, available: component.available }))
    ),
    components,
  }
}

export async function listCombos(container: MedusaContainer): Promise<ComboView[]> {
  const query = queryOf(container)
  const products = await listProducts(query, PRODUCT_FIELDS)
  const itemIds = new Set<string>()
  for (const product of products) {
    if (isComboMetadata(product.metadata)) continue
    for (const variant of product.variants || []) {
      const itemId = ownInventoryItemId(variant)
      if (itemId) itemIds.add(itemId)
    }
  }
  const stock = await availableByItem(query, [...itemIds])
  return products.flatMap((product) => {
    const combo = toComboView(product, products, stock)
    return combo ? [combo] : []
  })
}

export async function getCombo(container: MedusaContainer, id: string): Promise<ComboView> {
  const combos = await listCombos(container)
  const combo = combos.find((item) => item.id === id)
  if (!combo) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy combo")
  }
  return combo
}

export async function listCatalogOptions(container: MedusaContainer): Promise<CatalogOption[]> {
  const products = await listProducts(queryOf(container), [
    "id",
    "title",
    "thumbnail",
    "status",
    "metadata",
    "variants.id",
    "variants.title",
  ])
  return products.flatMap((product) => {
    if (!product.id || product.status === "rejected" || isComboMetadata(product.metadata)) return []
    const variants = (product.variants || []).flatMap((variant) => {
      if (!variant.id) return []
      return [{ id: variant.id, title: variant.title || "Mặc định" }]
    })
    if (variants.length === 0) return []
    return [{
      id: product.id,
      title: product.title || product.id,
      thumbnail: product.thumbnail || null,
      variants,
    }]
  })
}
