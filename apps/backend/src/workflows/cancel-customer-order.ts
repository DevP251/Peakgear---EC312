import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { recordCancelRefundStep } from "./steps/record-cancel-refund"
import { validateCustomerCancelOrderStep } from "./steps/validate-customer-cancel-order"
import type { CancelRefundInput } from "../lib/order-payment"

export type CancelCustomerOrderInput = {
  order_id: string
  customer_id: string
} & CancelRefundInput

export const cancelCustomerOrderWorkflow = createWorkflow(
  "cancel-customer-order",
  function (input: CancelCustomerOrderInput) {
    const validated = validateCustomerCancelOrderStep(input)
    const orderId = transform({ validated }, ({ validated }) => validated.order_id)
    const refundInput = transform({ validated }, ({ validated }) => ({
      order_id: validated.order_id,
      customer_id: validated.customer_id,
      refund_bank_name: validated.refund_bank_name,
      refund_account_number: validated.refund_account_number,
      refund_account_name: validated.refund_account_name,
      refund_amount: validated.refund_amount,
      previous_metadata: validated.previous_metadata,
    }))

    when({ validated }, ({ validated }) => validated.needs_refund).then(() => {
      recordCancelRefundStep(refundInput)
    })

    cancelOrderWorkflow.runAsStep({
      input: {
        order_id: orderId,
      },
    })

    return new WorkflowResponse({ id: orderId, canceled: true })
  }
)
