import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { confirmMockPaymentStep } from "./steps/mock-payment"

export type ConfirmMockPaymentInput = {
  order_id: string
  token: string
}

export const confirmMockPaymentWorkflow = createWorkflow(
  "confirm-mock-payment",
  function (input: ConfirmMockPaymentInput) {
    const confirmed = confirmMockPaymentStep(input)
    return new WorkflowResponse(confirmed)
  }
)
