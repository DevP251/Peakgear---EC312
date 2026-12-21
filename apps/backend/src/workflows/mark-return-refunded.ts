import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { markReturnRefundedStep } from "./steps/mark-return-refunded"

export const markReturnRefundedWorkflow = createWorkflow(
  "mark-return-refunded",
  function (input: { order_id: string; return_id: string }) {
    const result = markReturnRefundedStep(input)
    return new WorkflowResponse(result)
  }
)
