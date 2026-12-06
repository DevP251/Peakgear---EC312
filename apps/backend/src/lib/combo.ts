export const COMBO_KIND = "combo"

export const COMBO_ACTIVITIES = ["hiking", "trekking", "camping"] as const

export type ComboActivity = (typeof COMBO_ACTIVITIES)[number]

export const COMBO_CATEGORY_GROUPS = ["pack", "shelter", "sleep", "cook", "safety"] as const

export type ComboCategoryGroup = (typeof COMBO_CATEGORY_GROUPS)[number]

export type ComboComponentMeta = {
  product_id: string
  variant_id: string
  quantity: number
  catalog_id?: string
  category_group?: ComboCategoryGroup
}

export function integerAmount(value: unknown, depth = 0): number | null {
  if (depth > 3) return null
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  if (value && typeof value === "object") {
    const record = value as { value?: unknown; numeric?: unknown }
    if ("numeric" in record) return integerAmount(record.numeric, depth + 1)
    if ("value" in record) return integerAmount(record.value, depth + 1)
  }
  return null
}

export function isComboActivity(value: unknown): value is ComboActivity {
  return typeof value === "string" && (COMBO_ACTIVITIES as readonly string[]).includes(value)
}

export function isComboCategoryGroup(value: unknown): value is ComboCategoryGroup {
  return typeof value === "string" && (COMBO_CATEGORY_GROUPS as readonly string[]).includes(value)
}

export function isComboMetadata(metadata: unknown): boolean {
  return Boolean(
    metadata &&
      typeof metadata === "object" &&
      (metadata as { kind?: unknown }).kind === COMBO_KIND
  )
}

export function readComboComponents(metadata: unknown): ComboComponentMeta[] {
  if (!metadata || typeof metadata !== "object") return []
  const raw = (metadata as { components?: unknown }).components
  if (!Array.isArray(raw)) return []

  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return []
    const row = item as Record<string, unknown>
    const productId = typeof row.product_id === "string" ? row.product_id : ""
    const variantId = typeof row.variant_id === "string" ? row.variant_id : ""
    const quantity = integerAmount(row.quantity)
    if (!productId || !variantId || quantity == null || quantity < 1) return []
    const component: ComboComponentMeta = {
      product_id: productId,
      variant_id: variantId,
      quantity,
    }
    if (typeof row.catalog_id === "string" && row.catalog_id.trim()) {
      component.catalog_id = row.catalog_id
    }
    if (isComboCategoryGroup(row.category_group)) {
      component.category_group = row.category_group
    }
    return [component]
  })
}

export function readComboActivity(metadata: unknown): ComboActivity | null {
  if (!metadata || typeof metadata !== "object") return null
  const activity = (metadata as { activity?: unknown }).activity
  return isComboActivity(activity) ? activity : null
}

export function readComboUseCase(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object") return ""
  const useCase = (metadata as { use_case?: unknown }).use_case
  return typeof useCase === "string" ? useCase : ""
}

type PriceRow = {
  amount?: unknown
  currency_code?: string | null
  price_rules?: unknown[] | null
}

export function readVndPrice(prices: PriceRow[] | null | undefined): number | null {
  const rows = prices || []
  const plain = rows.find(
    (price) => price.currency_code === "vnd" && !(price.price_rules || []).length
  )
  const fallback = rows.find((price) => price.currency_code === "vnd")
  return integerAmount((plain || fallback)?.amount)
}

export function sellableSets(
  parts: { quantity: number; available: number }[]
): number {
  if (parts.length === 0) return 0
  return parts.reduce((sets, part) => {
    if (part.quantity < 1) return 0
    return Math.min(sets, Math.floor(Math.max(0, part.available) / part.quantity))
  }, Number.POSITIVE_INFINITY)
}
