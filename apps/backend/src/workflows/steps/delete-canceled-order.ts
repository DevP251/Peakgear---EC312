import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { deleteCanceledOrderBlockReason } from "../../lib/order-delete-guard"

type OrderRow = {
  id: string
  status?: string | null
  metadata?: Record<string, unknown> | null
  fulfillments?: { delivered_at?: string | Date | null; canceled_at?: string | Date | null }[] | null
}

export const deleteCanceledOrderStep = createStep(
  "delete-canceled-order",
  async (input: { order_id: string }, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "status",
        "metadata",
        "fulfillments.delivered_at",
        "fulfillments.canceled_at",
      ],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    if (!order) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }
    const blocked = deleteCanceledOrderBlockReason(order)
    if (blocked) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, blocked)
    }

    const orderModule = container.resolve(Modules.ORDER)
    await orderModule.deleteOrders(order.id)
    return new StepResponse({ id: order.id, deleted: true })
  }
)
