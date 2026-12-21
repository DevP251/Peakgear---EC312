import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { fulfillmentBlockReason } from "../../lib/order-fulfillment-guard"

type Input = {
  order_id: string
}

type OrderRow = {
  id: string
  status?: string | null
  metadata?: Record<string, unknown> | null
}

export const assertOrderFulfillableStep = createStep(
  "assert-order-fulfillable",
  async (input: Input, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "status", "metadata"],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }

    const reason = fulfillmentBlockReason(order)
    if (reason) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, reason)
    }

    return new StepResponse({ order_id: order.id })
  }
)
