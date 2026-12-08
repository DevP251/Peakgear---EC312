import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

type Input = {
  order_id: string
  customer_id: string
}

type OrderRow = {
  id: string
  status?: string | null
  customer_id?: string | null
  fulfillments?: { id: string; canceled_at?: string | null }[] | null
}

export const validateCustomerCancelOrderStep = createStep(
  "validate-customer-cancel-order",
  async (input: Input, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "status", "customer_id", "fulfillments.id", "fulfillments.canceled_at"],
      filters: { id: input.order_id },
    })
    const order = data[0] as OrderRow | undefined
    if (!order || order.customer_id !== input.customer_id) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Không tìm thấy đơn hàng.")
    }

    const hasOpenFulfillment = (order.fulfillments || []).some((item) => !item.canceled_at)
    if (order.status !== "pending" || hasOpenFulfillment) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Đơn đã được xác nhận, không hủy được."
      )
    }

    return new StepResponse({ order_id: order.id })
  }
)
