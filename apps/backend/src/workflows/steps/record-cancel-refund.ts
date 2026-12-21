import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateOrderWorkflow } from "@medusajs/medusa/core-flows"

type Input = {
  order_id: string
  customer_id: string
  refund_bank_name: string
  refund_account_number: string
  refund_account_name: string
  refund_amount: number
  previous_metadata: Record<string, unknown>
}

export const recordCancelRefundStep = createStep(
  "record-cancel-refund",
  async (input: Input, { container }) => {
    const metadata = {
      ...input.previous_metadata,
      payment_status: "pending_refund",
      refund_bank_name: input.refund_bank_name,
      refund_account_number: input.refund_account_number,
      refund_account_name: input.refund_account_name,
      refund_amount: input.refund_amount,
    }

    await updateOrderWorkflow(container).run({
      input: {
        id: input.order_id,
        user_id: input.customer_id,
        metadata,
      },
    })

    return new StepResponse(
      { recorded: true },
      {
        id: input.order_id,
        user_id: input.customer_id,
        metadata: input.previous_metadata,
      }
    )
  },
  async (previous, { container }) => {
    if (!previous) return
    await updateOrderWorkflow(container).run({ input: previous })
  }
)
