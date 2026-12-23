/**
 * Seed the four fixed Peakgear combos.
 *
 *   npx medusa exec ./src/scripts/seed-peakgear-combos.ts
 *
 * The price is the integer currently shown on the storefront. Re-running
 * skips handles that already exist, so the stored price is not recomputed.
 */
import fs from "fs"
import path from "path"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createComboWorkflow } from "../workflows/create-combo"
import { integerAmount, isComboMetadata, type ComboActivity, type ComboCategoryGroup } from "../lib/combo"

const CATALOG_PATH = process.env.PEAKGEAR_CATALOG_PATH || path.resolve(process.cwd(), "../storefront/src/mocks/catalog.json")

type CatalogProduct = {
  id: string
  name?: string
  price?: number
  thumbnail?: string
  variants?: { price?: number }[]
}

type PackComponent = {
  catalog_id: string
  category_group: ComboCategoryGroup
}

type PackSpec = {
  handle: string
  title: string
  subtitle: string
  description: string
  use_case: string
  activity: ComboActivity
  components: PackComponent[]
}

const PACKS: PackSpec[] = [
  {
    handle: "goi-day-hike-gon-nhe",
    title: "Gói Day-Hike Gọn Nhẹ",
    subtitle: "Hệ thống thiết yếu cho các chuyến đi bộ và leo đồi trong ngày (dưới 15km).",
    description: "Gồm balo gọn nhẹ, bình nước thể thao rảnh tay và đèn pin chiếu sáng an toàn cho hành trình trong ngày.",
    use_case: "Cung đường Hàm Lợn, Mộc Châu, Núi Bà Đen đi và về trong ngày.",
    activity: "hiking",
    components: [
      { catalog_id: "dec-8529024", category_group: "pack" },
      { catalog_id: "dec-8914321", category_group: "cook" },
      { catalog_id: "dec-8505682", category_group: "safety" },
    ],
  },
  {
    handle: "goi-trekking-cuoi-tuan",
    title: "Gói Trekking Cuối Tuần",
    subtitle: "Bộ trang bị đầy đủ đạt chuẩn sinh tồn 2 ngày 1 đêm qua đêm trong rừng.",
    description: "Gồm balo du lịch 40L, lều chống mưa 2 người, tấm lót ngủ cách nhiệt, bếp than gấp gọn và gậy leo núi.",
    use_case: "Trekking Tà Năng - Phan Dũng, Bidoup, Tà Xùa; cắm trại qua đêm.",
    activity: "trekking",
    components: [
      { catalog_id: "dec-8787845", category_group: "pack" },
      { catalog_id: "dec-8513471", category_group: "shelter" },
      { catalog_id: "fan-nh2650ws036-grn", category_group: "sleep" },
      { catalog_id: "fan-nh2550cf010-blk", category_group: "cook" },
      { catalog_id: "dec-8807204", category_group: "safety" },
    ],
  },
  {
    handle: "goi-chinh-phuc-chuyen-sau",
    title: "Gói Chinh Phục Chuyên Sâu",
    subtitle: "Cấu hình leo núi 4 mùa, chịu gió lạnh và thời tiết khắc nghiệt trên 2000m.",
    description: "Balo kỹ thuật điều chỉnh lưng, lều Ultralight 2 lớp, túi ngủ Comfort 5°C và dụng cụ ăn titan siêu nhẹ.",
    use_case: "Chinh phục Fansipan, Putaleng, Bạch Mộc Lương Tử mùa đông lạnh giá.",
    activity: "trekking",
    components: [
      { catalog_id: "fan-nh2650xb017-ngl", category_group: "pack" },
      { catalog_id: "fan-nh17t012-t-gy10", category_group: "shelter" },
      { catalog_id: "dec-8799899", category_group: "sleep" },
      { catalog_id: "fan-ne20253", category_group: "cook" },
    ],
  },
  {
    handle: "goi-cam-trai-thu-gian",
    title: "Gói Cắm Trại Thư Giãn",
    subtitle: "Không gian sống tiện nghi ven hồ, gia đình và nhóm bạn sum họp dịp cuối tuần.",
    description: "Lều 3 người thông thoáng, túi trống chống nước, nệm hơi tự phồng êm ái và bộ dụng cụ bếp cắm trại.",
    use_case: "Hồ Trị An, Hàm Lợn, Ba Vì; cắm trại dã ngoại gia đình thư giãn.",
    activity: "camping",
    components: [
      { catalog_id: "dec-8553542", category_group: "shelter" },
      { catalog_id: "fan-nh2450xb015-60b", category_group: "pack" },
      { catalog_id: "fan-nh2550ws025-s3g", category_group: "sleep" },
      { catalog_id: "fan-ne20171", category_group: "cook" },
    ],
  },
]

type GraphQuery = {
  graph: (args: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
    pagination?: { take: number; skip: number }
  }) => Promise<{ data: Record<string, unknown>[] }>
}

type InventoryLink = {
  inventory_item_id?: string
  required_quantity?: unknown
}

type StoredVariant = {
  id?: string
  inventory_items?: InventoryLink[] | null
  price_set?: { prices?: { amount?: unknown; currency_code?: string | null }[] | null } | null
}

type StoredProduct = {
  id?: string
  handle?: string | null
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  variants?: StoredVariant[] | null
}

function catalogPrice(product: CatalogProduct): number {
  if (Number.isInteger(product.price)) return product.price as number
  const variantPrice = product.variants?.find((variant) => Number.isInteger(variant.price))?.price
  return typeof variantPrice === "number" ? variantPrice : 0
}

function fixedPrice(prices: number[]): number {
  const sum = prices.reduce((total, price) => total + price, 0)
  const rate = prices.length >= 5 ? 20 : prices.length >= 4 ? 15 : prices.length >= 3 ? 10 : 0
  return Math.round(sum * (1 - rate / 100))
}

function variantPrice(variant: StoredVariant): number {
  const prices = variant.price_set?.prices || []
  const match = prices.find((price) => price.currency_code === "vnd")
  return integerAmount(match?.amount) ?? 0
}

function pickVariant(variants: StoredVariant[]): StoredVariant | null {
  const usable = variants.filter((variant) => {
    const links = variant.inventory_items || []
    return Boolean(variant.id) && links.length === 1 && Boolean(links[0]?.inventory_item_id)
  })
  usable.sort((left, right) => {
    const leftPrice = variantPrice(left) > 0 ? variantPrice(left) : Number.MAX_SAFE_INTEGER
    const rightPrice = variantPrice(right) > 0 ? variantPrice(right) : Number.MAX_SAFE_INTEGER
    return leftPrice - rightPrice || String(left.id).localeCompare(String(right.id))
  })
  return usable[0] || null
}

export default async function seedPeakgearCombos({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as GraphQuery

  if (!fs.existsSync(CATALOG_PATH)) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, `Catalog not found at ${CATALOG_PATH}`)
  }
  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8")) as CatalogProduct[]
  const catalogById = new Map(catalog.map((product) => [product.id, product]))

  const stored: StoredProduct[] = []
  for (let skip = 0; skip < 5000; skip += 100) {
    const { data } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "handle",
        "thumbnail",
        "metadata",
        "variants.id",
        "variants.inventory_items.inventory_item_id",
        "variants.inventory_items.required_quantity",
        "variants.price_set.prices.amount",
        "variants.price_set.prices.currency_code",
      ],
      pagination: { take: 100, skip },
    })
    stored.push(...(data as StoredProduct[]))
    if (data.length < 100) break
  }

  const handles = new Set(
    stored.map((product) => product.handle).filter((handle): handle is string => typeof handle === "string")
  )
  const byCatalog = new Map<string, StoredProduct>()
  for (const product of stored) {
    if (isComboMetadata(product.metadata)) continue
    const catalogId = product.metadata?.catalog_id
    if (typeof catalogId !== "string" || byCatalog.has(catalogId)) continue
    if (pickVariant(product.variants || [])) byCatalog.set(catalogId, product)
  }

  for (const pack of PACKS) {
    if (handles.has(pack.handle)) {
      logger.info(`Skipped existing combo ${pack.handle}`)
      continue
    }
    const components = pack.components.map((component) => {
      const source = catalogById.get(component.catalog_id)
      const storedProduct = byCatalog.get(component.catalog_id)
      const variant = pickVariant(storedProduct?.variants || [])
      if (!source || !variant?.id) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Missing catalog product ${component.catalog_id} for ${pack.handle}`
        )
      }
      return {
        variant_id: variant.id,
        quantity: 1,
        category_group: component.category_group,
        price: catalogPrice(source),
        thumbnail: storedProduct?.thumbnail || source.thumbnail || null,
      }
    })
    const thumbnail = components.find((component) => component.thumbnail?.startsWith("https://"))?.thumbnail
    const { result } = await createComboWorkflow(container).run({
      input: {
        title: pack.title,
        handle: pack.handle,
        subtitle: pack.subtitle,
        description: pack.description,
        use_case: pack.use_case,
        thumbnail,
        activity: pack.activity,
        price: fixedPrice(components.map((component) => component.price)),
        components: components.map((component) => ({
          variant_id: component.variant_id,
          quantity: component.quantity,
          category_group: component.category_group,
        })),
      },
    })
    handles.add(pack.handle)
    logger.info(`Created combo ${pack.handle} (${result.id})`)
  }
}
