import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"

export const FINDER_BUNDLE_CODE = "finder-bundle"
const FINDER_BUNDLE_RATE = 10

export type FinderAdjustmentChange = {
  created_ids: string[]
  restored: { id: string; item_id: string; amount: number }[]
}

type AdjustmentRow = {
  id?: string
  code?: string | null
  amount?: unknown
}

type CartLineRow = {
  id?: string
  quantity?: unknown
  unit_price?: unknown
  metadata?: Record<string, unknown> | null
  adjustments?: AdjustmentRow[] | null
}

type CartAdjustmentService = {
  addLineItemAdjustments: (
    cartId: string,
    adjustments: { item_id: string; code: string; amount: number }[]
  ) => Promise<{ id: string }[]>
  upsertLineItemAdjustments: (
    adjustments: { id: string; item_id: string; code: string; amount: number }[]
  ) => Promise<unknown>
  deleteLineItemAdjustments: (ids: string[]) => Promise<void>
}

type QueryService = {
  graph: (input: {
    entity: string
    fields: string[]
    filters?: Record<string, unknown>
  }) => Promise<{ data: unknown[] }>
}

export function integerAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.round(parsed) : null
  }
  if (!value || typeof value !== "object") return null

  const record = value as {
    numeric?: unknown
    value?: unknown
    raw?: { value?: unknown }
  }
  if (typeof record.numeric === "number" && Number.isFinite(record.numeric)) {
    return Math.round(record.numeric)
  }
  if (record.value !== undefined && record.value !== value) {
    const parsed = integerAmount(record.value)
    if (parsed != null) return parsed
  }
  if (record.raw?.value !== undefined) return integerAmount(record.raw.value)
  return null
}

export function finderDiscountAmount(unitPrice: number, quantity: number): number {
  return Math.round((unitPrice * quantity * FINDER_BUNDLE_RATE) / 100)
}

const emptyChange = (): FinderAdjustmentChange => ({
  created_ids: [],
  restored: [],
})

export async function syncFinderBundleAdjustments(
  container: MedusaContainer,
  cartId: string
): Promise<FinderAdjustmentChange> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY) as QueryService
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "items.id",
      "items.quantity",
      "items.unit_price",
      "items.metadata",
      "items.adjustments.id",
      "items.adjustments.code",
      "items.adjustments.amount",
    ],
    filters: { id: cartId },
  })
  const cart = data[0] as { items?: CartLineRow[] | null } | undefined
  const items = cart?.items || []
  const finderLines = items.filter(
    (item) => item.id && item.metadata?.bundle_source === "finder"
  )
  if (finderLines.length === 0) return emptyChange()

  const toCreate: { item_id: string; code: string; amount: number }[] = []
  const toUpdate: { id: string; item_id: string; code: string; amount: number }[] = []
  const restored: FinderAdjustmentChange["restored"] = []
  const duplicateIds: string[] = []

  for (const item of finderLines) {
    const unitPrice = integerAmount(item.unit_price)
    const quantity = integerAmount(item.quantity)
    if (!item.id || unitPrice == null || quantity == null || quantity <= 0) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Không tính được giảm giá cho dòng bộ Gear-Finder"
      )
    }
    const expected = finderDiscountAmount(unitPrice, quantity)
    const matches = (item.adjustments || []).filter(
      (adjustment) => adjustment.code === FINDER_BUNDLE_CODE && adjustment.id
    )
    const current = matches[0]
    for (const extra of matches.slice(1)) {
      if (extra.id) duplicateIds.push(extra.id)
    }
    const currentAmount = current ? integerAmount(current.amount) : null
    if (current?.id && currentAmount === expected) continue
    if (current?.id) {
      restored.push({
        id: current.id,
        item_id: item.id,
        amount: currentAmount ?? 0,
      })
      toUpdate.push({
        id: current.id,
        item_id: item.id,
        code: FINDER_BUNDLE_CODE,
        amount: expected,
      })
    } else {
      toCreate.push({
        item_id: item.id,
        code: FINDER_BUNDLE_CODE,
        amount: expected,
      })
    }
  }

  if (toCreate.length === 0 && toUpdate.length === 0 && duplicateIds.length === 0) {
    return emptyChange()
  }

  const cartModule = container.resolve(Modules.CART) as CartAdjustmentService
  if (toUpdate.length > 0) {
    await cartModule.upsertLineItemAdjustments(toUpdate)
  }
  const created =
    toCreate.length > 0
      ? await cartModule.addLineItemAdjustments(cartId, toCreate)
      : []
  if (duplicateIds.length > 0) {
    await cartModule.deleteLineItemAdjustments(duplicateIds)
  }

  return {
    created_ids: created.map((adjustment) => adjustment.id).filter(Boolean),
    restored,
  }
}

export async function revertFinderBundleAdjustments(
  container: MedusaContainer,
  change: FinderAdjustmentChange | null | undefined
): Promise<void> {
  if (!change) return
  const cartModule = container.resolve(Modules.CART) as CartAdjustmentService
  if (change.created_ids.length > 0) {
    try {
      await cartModule.deleteLineItemAdjustments(change.created_ids)
    } catch (error) {
      const message = error instanceof Error ? error.message.toLowerCase() : ""
      if (!message.includes("not found")) throw error
    }
  }
  if (change.restored.length > 0) {
    await cartModule.upsertLineItemAdjustments(
      change.restored.map((adjustment) => ({
        id: adjustment.id,
        item_id: adjustment.item_id,
        code: FINDER_BUNDLE_CODE,
        amount: adjustment.amount,
      }))
    )
  }
}

export const syncFinderBundleAdjustmentsStep = createStep(
  "sync-finder-bundle-adjustments",
  async (input: { cart_id: string }, { container }) => {
    const change = await syncFinderBundleAdjustments(container, input.cart_id)
    return new StepResponse(change, change)
  },
  async (change, { container }) => {
    await revertFinderBundleAdjustments(container, change)
  }
)
