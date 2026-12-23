import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { isPendingRefundStatus, isRefundedStatus } from "../../lib/order-payment"
import {
  refundableReceivedQuantity,
  returnRefundAmount,
  type ReceivedReturnItem,
  type ReturnRefundLine,
} from "../../lib/order-return-refund"

type OrderRow = {
  id: string
  metadata?: Record<string, unknown> | null
  items?: ReturnRefundLine[] | null
}

type ReturnRow = {
  id: string
  items?: ReceivedReturnItem[] | null
}

export const markReturnRefundedStep = createStep<
  { order_id: string; return_id: string },
  { pending_refund: boolean; changed: boolean },
  { id: string; metadata: Record<string, unknown> } | false
>(
  "mark-return-refunded",
  async (input: { order_id: string; return_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: returns } = await query.graph({
      entity: "return",
      fields: [
        "id",
        "items.item_id",
        "items.received_quantity",
        "items.damaged_quantity",
        "items.quantity",
        "items.item.id",
      ],
      filters: { id: input.return_id },
    })
    const orderReturn = returns[0] as ReturnRow | undefined
    const receivedItems = orderReturn?.items || []
    const received = receivedItems.some((item) => refundableReceivedQuantity(item) > 0)
    if (!received) {
      return new StepResponse({ pending_refund: false, changed: false }, false as const)
    }

    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "metadata",
        "items.id",
        "items.quantity",
        "items.unit_price",
        "items.discount_total",
        "items.total",
      ],
      filters: { id: input.order_id },
    })
    const order = orders[0] as OrderRow | undefined
    if (!order) {
      return new StepResponse({ pending_refund: false, changed: false }, false as const)
    }

    const current = order.metadata || {}
    if (isPendingRefundStatus(current) || isRefundedStatus(current)) {
      return new StepResponse({
        pending_refund: isPendingRefundStatus(current),
        changed: false,
      }, false as const)
    }

    const previous = { ...current }
    const orderModule = container.resolve(Modules.ORDER)
    await orderModule.updateOrders(order.id, {
      metadata: {
        ...previous,
        payment_status: "pending_refund",
        refund_amount: returnRefundAmount(order.items || [], receivedItems),
      },
    })

    return new StepResponse(
      { pending_refund: true, changed: true },
      { id: order.id, metadata: previous }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    const orderModule = container.resolve(Modules.ORDER)
    await orderModule.updateOrders(previous.id, {
      metadata: previous.metadata,
    })
  }
)
