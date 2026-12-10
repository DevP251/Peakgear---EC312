import { medusaPublishableKey } from "@/lib/env"
import { isComboIndex, mapCombo, type RawComboProduct } from "@/lib/map-combo"
import { mapMedusaProduct, type MedusaCatalogProduct } from "@/lib/map-product"
import { sdk } from "@/lib/medusa"
import { normalizeCatalog } from "@/lib/normalize-catalog"
import type { CatalogProduct, Combo } from "@/lib/types"

const PAGE_SIZE = 50
const INDEX_PAGE_SIZE = 100
const DETAIL_PAGE_SIZE = 50

const PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "description",
  "thumbnail",
  "metadata",
  "*images",
  "*variants",
  "*variants.calculated_price",
  "*variants.options",
  "*variants.options.option",
  "+variants.inventory_quantity",
].join(",")

const COMBO_FIELDS = [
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

let regionPromise: Promise<string> | null = null

function requireKey() {
  if (!medusaPublishableKey) {
    throw new Error("Thiếu khóa publishable trong cấu hình ứng dụng.")
  }
}

export function getRegionId(): Promise<string> {
  requireKey()
  if (!regionPromise) {
    regionPromise = sdk.store.region
      .list({ limit: 20, fields: "id,currency_code,*countries" })
      .then(({ regions }) => {
        const region = regions.find(
          (item) =>
            item.currency_code === "vnd" ||
            (item.countries || []).some((country) => country.iso_2 === "vn")
        )
        if (!region) throw new Error("Không tìm thấy khu vực Việt Nam trên Medusa.")
        return region.id
      })
      .catch((error) => {
        regionPromise = null
        throw error
      })
  }
  return regionPromise
}

export async function fetchCatalogProducts(): Promise<CatalogProduct[]> {
  const regionId = await getRegionId()
  const products: CatalogProduct[] = []
  let offset = 0
  let count = Number.POSITIVE_INFINITY

  while (offset < count) {
    const page = await sdk.store.product.list({
      limit: PAGE_SIZE,
      offset,
      region_id: regionId,
      order: "-created_at",
      fields: PRODUCT_FIELDS,
    })
    const batch = (page.products || []) as MedusaCatalogProduct[]
    if (batch.length === 0) break
    for (const product of batch) {
      const mapped = mapMedusaProduct(product)
      if (mapped) products.push(mapped)
    }
    count = typeof page.count === "number" ? page.count : offset + batch.length
    offset += batch.length
  }

  return normalizeCatalog(products)
}

async function listRaw(query: {
  fields: string
  limit: number
  offset?: number
  region_id?: string
  id?: string[]
}): Promise<{ products: RawComboProduct[]; count: number }> {
  const page = await sdk.store.product.list(query)
  return {
    products: (page.products || []) as RawComboProduct[],
    count: typeof page.count === "number" ? page.count : (page.products || []).length,
  }
}

export async function fetchCombos(): Promise<Combo[]> {
  requireKey()
  const indexed: RawComboProduct[] = []
  let offset = 0
  let count = Number.POSITIVE_INFINITY

  while (offset < count) {
    const page = await listRaw({
      limit: INDEX_PAGE_SIZE,
      offset,
      fields: "id,metadata",
    })
    if (page.products.length === 0) break
    indexed.push(...page.products)
    count = page.count
    offset += page.products.length
  }

  const combos = indexed.filter((product) => isComboIndex(product))
  const ids = new Set<string>()
  for (const combo of combos) {
    ids.add(combo.id)
    const components = combo.metadata?.components
    if (!Array.isArray(components)) continue
    for (const component of components) {
      if (!component || typeof component !== "object") continue
      const productId = (component as { product_id?: unknown }).product_id
      if (typeof productId === "string" && productId) ids.add(productId)
    }
  }
  if (ids.size === 0) return []

  const regionId = await getRegionId()
  const detailed: RawComboProduct[] = []
  const idList = [...ids]
  for (let start = 0; start < idList.length; start += DETAIL_PAGE_SIZE) {
    const page = await listRaw({
      id: idList.slice(start, start + DETAIL_PAGE_SIZE),
      limit: DETAIL_PAGE_SIZE,
      region_id: regionId,
      fields: COMBO_FIELDS,
    })
    detailed.push(...page.products)
  }

  const byId = new Map(detailed.map((product) => [product.id, product]))
  const mapped: Combo[] = []
  for (const combo of combos) {
    const product = byId.get(combo.id)
    if (!product) continue
    const bundle = mapCombo(product, byId)
    if (bundle) mapped.push(bundle)
  }
  return mapped
}
