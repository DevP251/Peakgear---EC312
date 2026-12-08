import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import { validateCustomerCancelOrderStep } from "./steps/validate-customer-cancel-order"

export type CancelCustomerOrderInput = {
  order_id: string
  customer_id: string
}

export const cancelCustomerOrderWorkflow = createWorkflow(
  "cancel-customer-order",
  function (input: CancelCustomerOrderInput) {
    const validated = validateCustomerCancelOrderStep(input)
    const orderId = transform({ validated }, ({ validated }) => validated.order_id)

    cancelOrderWorkflow.runAsStep({
      input: {
        order_id: orderId,
      },
    })

    return new WorkflowResponse({ id: orderId, canceled: true })
  }
)
