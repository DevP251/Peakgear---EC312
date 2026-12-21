import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { markOrderRefundedStep } from "./steps/mark-order-refunded"

export const markOrderRefundedWorkflow = createWorkflow(
  "mark-order-refunded",
  function (input: { order_id: string }) {
    const marked = markOrderRefundedStep(input)
    return new WorkflowResponse(marked)
  }
)
