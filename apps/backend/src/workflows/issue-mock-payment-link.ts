import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { issueMockPaymentLinkStep } from "./steps/mock-payment"

export type IssueMockPaymentLinkInput = {
  order_id: string
  customer_id: string
}

export const issueMockPaymentLinkWorkflow = createWorkflow(
  "issue-mock-payment-link",
  function (input: IssueMockPaymentLinkInput) {
    const issued = issueMockPaymentLinkStep(input)
    return new WorkflowResponse(issued)
  }
)
