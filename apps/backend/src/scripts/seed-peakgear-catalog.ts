/**
 * Seed the Peakgear catalog into Medusa.
 *
 *   npx medusa exec ./src/scripts/seed-peakgear-catalog.ts
 *
 * Prices stay integer vnd. Re-running skips handles that already exist and
 * only fills inventory levels that are still missing.
 */
import fs from "fs"
import path from "path"
import { createInventoryLevelsWorkflow, createProductsWorkflow } from "@medusajs/medusa/core-flows"
import { ContainerRegistrationKeys, MedusaError, ProductStatus } from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"

const BATCH_SIZE = 5
const LEVEL_BATCH = 100
const CATALOG_PATH = process.env.PEAKGEAR_CATALOG_PATH || path.resolve(process.cwd(), "../storefront/src/mocks/catalog.json")

type CatalogVariant = {
  id?: string
  sku?: string
  title?: string
  color?: string | null
  size?: string | null
  price?: number
  stock?: number
}

type CatalogProduct = {
  id: string
  sku?: string
  name?: string
  handle?: string
  brand?: string
  description?: string
  shortDescription?: string
  price?: number
  stock?: number
  thumbnail?: string
  images?: string[]
  source?: string
  activities?: string[]
  weightGrams?: number
  variants?: CatalogVariant[]
  spec_filters?: { group?: string; weight_max_g?: number }
}

type BuiltVariant = {
  catalogVariantId: string
  title: string
  sku: string
  stock: number
  options: Record<string, string>
  price: number
}

type GraphQuery = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { take: number; skip: number }
  }) => Promise<{ data: Record<string, unknown>[] }>
}

function label(value: unknown, fallback: string) {
  const text = typeof value === "string" ? value.trim() : ""
  return text || fallback
}

function claimSku(raw: string, used: Set<string>) {
  const base = raw.trim().slice(0, 80) || "SKU"
  if (!used.has(base)) {
    used.add(base)
    return base
  }
  let index = 2
  while (used.has(`${base}-${index}`)) index += 1
  const next = `${base}-${index}`
  used.add(next)
  return next
}

function cloudImages(product: CatalogProduct) {
  const urls = [product.thumbnail, ...(product.images || [])].filter(
    (url): url is string => typeof url === "string" && url.startsWith("https://res.cloudinary.com/")
  )
  return [...new Set(urls)]
}

function buildVariants(product: CatalogProduct, usedSkus: Set<string>): BuiltVariant[] {
  const source = product.variants?.length
    ? product.variants
    : [{
      id: product.id,
      sku: product.sku,
      title: "Mặc định",
      price: product.price,
      stock: product.stock,
    }]
  const hasColor = source.some((variant) => label(variant.color, "") !== "")
  const seen = new Map<string, number>()

  return source.map((variant, index) => {
    let size = label(variant.size, "Mặc định")
    const color = label(variant.color, "Mặc định")
    const combo = hasColor ? `${size}\u0000${color}` : size
    const count = (seen.get(combo) || 0) + 1
    seen.set(combo, count)
    if (count > 1) size = `${size} (${count})`

    const options: Record<string, string> = hasColor
      ? { "Kích thước": size, "Màu": color }
      : { "Kích thước": size }
    const price = Number.isInteger(variant.price) ? variant.price as number : product.price || 0

    return {
      catalogVariantId: variant.id || `${product.id}-${index + 1}`,
      title: hasColor ? `${size} / ${color}` : size,
      sku: claimSku(variant.sku || product.sku || product.id, usedSkus),
      stock: Math.max(0, Math.round(variant.stock || 0)),
      options,
      price,
    }
  })
}

function optionValues(variants: BuiltVariant[], title: string) {
  return [...new Set(variants.map((variant) => variant.options[title]).filter(Boolean))]
}

export default async function seedPeakgearCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as GraphQuery

  if (!fs.existsSync(CATALOG_PATH)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Catalog not found at ${CATALOG_PATH}`)
  }

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8")) as CatalogProduct[]
  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
    pagination: { take: 20, skip: 0 },
  })
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id", "name"],
    pagination: { take: 20, skip: 0 },
  })
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
    pagination: { take: 20, skip: 0 },
  })
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["handle"],
    pagination: { take: 1000, skip: 0 },
  })
  const existingVariants: Record<string, unknown>[] = []
  for (let skip = 0; skip < 10000; skip += 200) {
    const { data } = await query.graph({
      entity: "product_variant",
      fields: ["sku"],
      pagination: { take: 200, skip },
    })
    existingVariants.push(...data)
    if (data.length < 200) break
  }

  const salesChannel = salesChannels.find((row) => row.name === "Peakgear Storefront") || salesChannels[0]
  const shippingProfile = shippingProfiles[0]
  const stockLocation = stockLocations.find((row) => row.name === "Kho TP. Hồ Chí Minh") || stockLocations[0]

  if (!salesChannel?.id || !shippingProfile?.id || !stockLocation?.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Missing sales channel, shipping profile, or stock location."
    )
  }

  const takenHandles = new Set(
    existingProducts.map((product) => product.handle).filter((handle): handle is string => typeof handle === "string")
  )
  const usedSkus = new Set(
    existingVariants.map((variant) => variant.sku).filter((sku): sku is string => typeof sku === "string" && sku.length > 0)
  )

  const stockByCatalogVariant = new Map<string, number>()
  const products: Record<string, unknown>[] = []

  for (const product of catalog) {
    const handle = product.handle
    if (!handle || !product.spec_filters?.group || !product.name) continue
    const variants = buildVariants(product, takenHandles.has(handle) ? new Set(usedSkus) : usedSkus)
    for (const variant of variants) stockByCatalogVariant.set(variant.catalogVariantId, variant.stock)
    if (takenHandles.has(handle)) continue

    const images = cloudImages(product)
    const sizeValues = optionValues(variants, "Kích thước")
    const colorValues = optionValues(variants, "Màu")
    const weight = product.spec_filters.weight_max_g || product.weightGrams

    products.push({
      title: product.name,
      handle,
      subtitle: product.brand || undefined,
      description: product.description || product.shortDescription || product.name,
      status: ProductStatus.PUBLISHED,
      thumbnail: images[0],
      images: images.map((url) => ({ url })),
      weight: typeof weight === "number" && weight > 0 ? Math.round(weight) : undefined,
      shipping_profile_id: shippingProfile.id,
      sales_channels: [{ id: salesChannel.id }],
      metadata: {
        catalog_id: product.id,
        gear_group: product.spec_filters.group,
        spec_filters: product.spec_filters,
        has_spec_filters: true,
        source: product.source || null,
        brand: product.brand || null,
        activities: product.activities || [],
      },
      options: [
        { title: "Kích thước", values: sizeValues },
        ...(colorValues.length ? [{ title: "Màu", values: colorValues }] : []),
      ],
      variants: variants.map((variant) => ({
        title: variant.title,
        sku: variant.sku,
        options: variant.options,
        manage_inventory: true,
        metadata: { catalog_variant_id: variant.catalogVariantId },
        prices: [{ amount: variant.price, currency_code: "vnd" }],
      })),
    })
  }

  logger.info(`Creating ${products.length} products. ${takenHandles.size} handles already exist.`)

  for (let start = 0; start < products.length; start += BATCH_SIZE) {
    const batch = products.slice(start, start + BATCH_SIZE)
    await createProductsWorkflow(container).run({
      input: { products: batch as never },
    })
    logger.info(`Created ${Math.min(start + batch.length, products.length)}/${products.length} catalog products`)
  }

  const handles = catalog.map((product) => product.handle).filter((handle): handle is string => Boolean(handle))
  const levels: { inventory_item_id: string; location_id: string; stocked_quantity: number }[] = []

  for (let start = 0; start < handles.length; start += 50) {
    const { data: rows } = await query.graph({
      entity: "product",
      fields: [
        "variants.metadata",
        "variants.inventory_items.inventory_item_id",
      ],
      filters: { handle: handles.slice(start, start + 50) },
      pagination: { take: 50, skip: 0 },
    })

    const itemIds: string[] = []
    const stockByItem = new Map<string, number>()
    for (const row of rows) {
      const variants = (row.variants || []) as {
        metadata?: { catalog_variant_id?: string } | null
        inventory_items?: { inventory_item_id?: string }[] | null
      }[]
      for (const variant of variants) {
        const itemId = variant.inventory_items?.[0]?.inventory_item_id
        const catalogVariantId = variant.metadata?.catalog_variant_id
        if (!itemId || !catalogVariantId) continue
        itemIds.push(itemId)
        stockByItem.set(itemId, stockByCatalogVariant.get(catalogVariantId) ?? 0)
      }
    }

    const existingItemIds = new Set<string>()
    if (itemIds.length) {
      const { data: existingLevels } = await query.graph({
        entity: "inventory_level",
        fields: ["inventory_item_id", "location_id"],
        filters: { inventory_item_id: itemIds, location_id: stockLocation.id },
        pagination: { take: 5000, skip: 0 },
      })
      for (const level of existingLevels) {
        if (level.location_id === stockLocation.id && typeof level.inventory_item_id === "string") {
          existingItemIds.add(level.inventory_item_id)
        }
      }
    }

    for (const [itemId, stockedQuantity] of stockByItem) {
      if (existingItemIds.has(itemId)) continue
      levels.push({
        inventory_item_id: itemId,
        location_id: stockLocation.id as string,
        stocked_quantity: stockedQuantity,
      })
    }
  }

  for (let start = 0; start < levels.length; start += LEVEL_BATCH) {
    await createInventoryLevelsWorkflow(container).run({
      input: { inventory_levels: levels.slice(start, start + LEVEL_BATCH) },
    })
    logger.info(`Stocked ${Math.min(start + LEVEL_BATCH, levels.length)}/${levels.length} inventory levels`)
  }

  logger.info(`Peakgear catalog seed finished. Products created this run: ${products.length}. Inventory levels created: ${levels.length}.`)
}
