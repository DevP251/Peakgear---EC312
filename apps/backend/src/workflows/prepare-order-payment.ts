import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareOrderPaymentStep } from "./steps/prepare-order-payment"

export const prepareOrderPaymentWorkflow = createWorkflow(
  "prepare-order-payment",
  function (input: { order_id: string; customer_id?: string }) {
    const prepared = prepareOrderPaymentStep(input)
    return new WorkflowResponse(prepared)
  }
)
