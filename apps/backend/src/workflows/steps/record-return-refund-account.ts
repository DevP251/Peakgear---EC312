import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"

type Input = {
  order_id: string
  customer_id: string
  refund_bank_name: string
  refund_account_number: string
  refund_account_name: string
}

type OrderRow = {
  id: string
  metadata?: Record<string, unknown> | null
}

export const recordReturnRefundAccountStep = createStep(
  "record-return-refund-account",
  async (input: Input, { container }) => {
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

    const previous = { ...(order.metadata || {}) }
    await updateOrderWorkflow(container).run({
      input: {
        id: order.id,
        user_id: input.customer_id,
        metadata: {
          ...previous,
          refund_bank_name: input.refund_bank_name.trim(),
          refund_account_number: input.refund_account_number.trim(),
          refund_account_name: input.refund_account_name.trim(),
        },
      },
    })

    return new StepResponse(
      { recorded: true },
      {
        id: order.id,
        user_id: input.customer_id,
        metadata: previous,
      }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    await updateOrderWorkflow(container).run({ input: previous })
  }
)
