import type { FinderRecommendations, Product } from "@/types/storefront"
import {
  findCatalogProduct,
  previewFinderOnCatalog,
  queryCollectionBrands,
  queryProductList,
  recommendFinderOnCatalog,
  type CatalogQuery,
} from "./mock-adapter"
import { mapMedusaProduct, type MedusaCatalogProduct } from "./map-medusa-product"
import { applyReviewSummaries, listReviewSummaries } from "@/lib/medusa-reviews"
import { sdk } from "./sdk"

const PRODUCT_FIELDS = [
  "id",
  "title",
  "handle",
  "description",
  "thumbnail",
  "weight",
  "metadata",
  "*images",
  "*variants",
  "*variants.calculated_price",
  "*variants.options",
  "*variants.options.option",
  "+variants.inventory_quantity",
].join(",")

const PAGE_SIZE = 50
const PAGE_CONCURRENCY = 4

let regionIdPromise: Promise<string> | null = null
let catalogPromise: Promise<Product[]> | null = null
const recentRecommendations = new Map<string, FinderRecommendations>()

export async function getVietnamRegionId(): Promise<string> {
  if (!regionIdPromise) {
    regionIdPromise = sdk.store.region
      .list({ limit: 20, fields: "id,currency_code,*countries" })
      .then(({ regions }) => {
        const region = regions.find(
          (item) =>
            item.currency_code === "vnd" ||
            (item.countries || []).some((country) => country.iso_2 === "vn")
        )
        if (!region) {
          throw new Error("Không tìm thấy khu vực Việt Nam trên Medusa.")
        }
        return region.id
      })
      .catch((error) => {
        regionIdPromise = null
        throw error
      })
  }
  return regionIdPromise
}

async function listCatalogPage(regionId: string, offset: number) {
  const page = await sdk.store.product.list({
    limit: PAGE_SIZE,
    offset,
    region_id: regionId,
    order: "-created_at",
    fields: PRODUCT_FIELDS,
  })
  return {
    offset,
    count: typeof page.count === "number" ? page.count : null,
    products: (page.products || []) as MedusaCatalogProduct[],
  }
}

function mapCatalogPage(products: MedusaCatalogProduct[]): Product[] {
  const mapped: Product[] = []
  for (const product of products) {
    const next = mapMedusaProduct(product)
    if (next) mapped.push(next)
  }
  return mapped
}

async function fetchLiveCatalog(): Promise<Product[]> {
  const regionId = await getVietnamRegionId()
  const first = await listCatalogPage(regionId, 0)
  const count = first.count ?? first.products.length
  const pages = [first.products]
  const offsets: number[] = []
  for (let offset = PAGE_SIZE; offset < count; offset += PAGE_SIZE) {
    offsets.push(offset)
  }

  for (let index = 0; index < offsets.length; index += PAGE_CONCURRENCY) {
    const batch = offsets.slice(index, index + PAGE_CONCURRENCY)
    const results = await Promise.all(batch.map((offset) => listCatalogPage(regionId, offset)))
    results.sort((left, right) => left.offset - right.offset)
    for (const result of results) {
      if (result.products.length > 0) pages.push(result.products)
    }
  }

  return pages.flatMap(mapCatalogPage)
}

export function loadLiveCatalog(): Promise<Product[]> {
  if (!catalogPromise) {
    catalogPromise = fetchLiveCatalog().catch((error) => {
      catalogPromise = null
      throw error
    })
  }
  return catalogPromise
}

async function catalogWithRatings() {
  const [products, summaries] = await Promise.all([
    loadLiveCatalog(),
    listReviewSummaries().catch(() => []),
  ])
  return applyReviewSummaries(products, summaries, (product) => product.medusaId || product.id)
}

export const liveCatalog = {
  async getProducts(params?: CatalogQuery) {
    return queryProductList(await catalogWithRatings(), params)
  },

  async getProductByHandle(handle: string): Promise<Product | null> {
    return findCatalogProduct(await catalogWithRatings(), handle)
  },

  async getCollectionBrands(collection?: string) {
    return queryCollectionBrands(await catalogWithRatings(), collection)
  },

  async previewFinderMatch(answers: Record<string, unknown>) {
    return previewFinderOnCatalog(await catalogWithRatings(), answers)
  },

  async submitFinderAnswers(answers: Record<string, unknown>): Promise<FinderRecommendations> {
    const rec = recommendFinderOnCatalog(await catalogWithRatings(), answers)
    if (rec.id) recentRecommendations.set(rec.id, rec)
    return rec
  },

  async getFinderRecommendationsById(id: string): Promise<FinderRecommendations> {
    const found = recentRecommendations.get(id)
    if (found) return found
    const fallback = recommendFinderOnCatalog(await catalogWithRatings(), {})
    fallback.id = id
    fallback.isFallback = true
    recentRecommendations.set(id, fallback)
    return fallback
  },
}
