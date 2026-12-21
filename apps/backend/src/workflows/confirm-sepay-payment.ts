import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { confirmSepayPaymentStep } from "./steps/confirm-sepay-payment"
import type { SepayWebhookPayload } from "../lib/sepay-webhook"

export const confirmSepayPaymentWorkflow = createWorkflow(
  "confirm-sepay-payment",
  function (input: { payload: SepayWebhookPayload }) {
    const confirmed = confirmSepayPaymentStep(input)
    return new WorkflowResponse(confirmed)
  }
)
