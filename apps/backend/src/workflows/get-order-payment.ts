import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { getOrderPaymentStep } from "./steps/get-order-payment"

export const getOrderPaymentWorkflow = createWorkflow(
  "get-order-payment",
  function (input: { order_id: string; customer_id: string }) {
    const payment = getOrderPaymentStep(input)
    return new WorkflowResponse(payment)
  }
)
