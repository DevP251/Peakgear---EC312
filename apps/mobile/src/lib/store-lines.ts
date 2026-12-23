import type { CartLine } from "@/lib/types"

type StoreOption = {
  value?: string | null
  option?: { title?: string | null } | null
}

type StoreAdjustment = {
  code?: string | null
  amount?: number | string | null
}

export type StoreLine = {
  id: string
  title?: string | null
  quantity?: number | null
  unit_price?: number | string | null
  discount_total?: number | string | null
  thumbnail?: string | null
  product_id?: string | null
  product_title?: string | null
  product_handle?: string | null
  variant_id?: string | null
  variant_sku?: string | null
  variant_title?: string | null
  metadata?: Record<string, unknown> | null
  detail?: {
    return_requested_quantity?: number | null
    return_received_quantity?: number | null
    return_dismissed_quantity?: number | null
  } | null
  adjustments?: StoreAdjustment[] | null
  variant?: {
    sku?: string | null
    title?: string | null
    product?: {
      id?: string | null
      handle?: string | null
      thumbnail?: string | null
      title?: string | null
      metadata?: Record<string, unknown> | null
    } | null
    options?: StoreOption[] | null
  } | null
}

export function readAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  if (value && typeof value === "object" && "numeric" in value) {
    return readAmount((value as { numeric?: unknown }).numeric)
  }
  return null
}

function optionValue(line: StoreLine, title: string): string | undefined {
  const match = (line.variant?.options || []).find(
    (option) => (option.option?.title || "").trim().toLowerCase() === title
  )
  const value = match?.value?.trim()
  return value || undefined
}

const BULKY_GEAR_GROUPS = new Set(["tent", "pole"])

function lineIsBulky(line: StoreLine): boolean {
  const metadata = line.variant?.product?.metadata
  const group = metadata?.gear_group
  if (typeof group === "string" && BULKY_GEAR_GROUPS.has(group)) return true
  const components = metadata?.components
  if (!Array.isArray(components)) return false
  return components.some((component) => {
    if (!component || typeof component !== "object") return false
    const record = component as Record<string, unknown>
    if (record.category_group === "shelter") return true
    return typeof record.gear_group === "string" && BULKY_GEAR_GROUPS.has(record.gear_group)
  })
}

function finderDiscount(line: StoreLine): number {
  const adjustments = (line.adjustments || []).filter((item) => item.code === "finder-bundle")
  if (adjustments.length > 0) {
    return adjustments.reduce((sum, item) => sum + (readAmount(item.amount) || 0), 0)
  }
  return readAmount(line.discount_total) ?? 0
}

export function mapStoreLines(items: StoreLine[] | null | undefined): CartLine[] {
  const lines: CartLine[] = []
  for (const line of items || []) {
    if (!line.id) continue
    const price = readAmount(line.unit_price)
    if (price == null) continue
    const name = line.product_title || line.variant?.product?.title || line.title || "Sản phẩm"
    const image = line.thumbnail || line.variant?.product?.thumbnail || ""
    const isCombo = line.variant?.product?.metadata?.kind === "combo"
    const comboHandle = line.variant?.product?.handle || line.product_handle || ""
    const finder = !isCombo && line.metadata?.bundle_source === "finder"
    const bundleIdValue = line.metadata?.bundle_id
    const bundleId = typeof bundleIdValue === "string" ? bundleIdValue : undefined
    lines.push({
      id: line.id,
      productId: line.product_id || line.variant?.product?.id || undefined,
      name,
      image,
      price,
      quantity: line.quantity || 1,
      sku: isCombo && comboHandle ? comboHandle : line.variant_sku || line.variant?.sku || line.variant_id || line.id,
      variantSize: optionValue(line, "kích thước"),
      variantColor: optionValue(line, "màu"),
      bundleId: finder ? bundleId : undefined,
      bundleSource: isCombo ? "preset" : finder ? "finder" : undefined,
      discountAmount: finder ? finderDiscount(line) : undefined,
      bulky: lineIsBulky(line),
    })
  }
  return lines
}
