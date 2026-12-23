import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { markRefundedBlockReason, paymentStatusOf } from "../../lib/order-payment"

type OrderRow = {
  id: string
  metadata?: Record<string, unknown> | null
}

export const markOrderRefundedStep = createStep<
  { order_id: string },
  { refunded: boolean; changed: boolean },
  { id: string; metadata: Record<string, unknown> } | false
>(
  "mark-order-refunded",
  async (input: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "metadata"],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }
    if (paymentStatusOf(order.metadata) === "refunded") {
      return new StepResponse({ refunded: true, changed: false }, false as const)
    }
    const blocked = markRefundedBlockReason(order.metadata)
    if (blocked) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, blocked)
    }

    const previous = { ...(order.metadata || {}) }
    const orderModule = container.resolve(Modules.ORDER)
    await orderModule.updateOrders(order.id, {
      metadata: {
        ...previous,
        payment_status: "refunded",
      },
    })

    return new StepResponse(
      { refunded: true, changed: true },
      {
        id: order.id,
        metadata: previous,
      }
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
