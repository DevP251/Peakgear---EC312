import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { deleteCanceledOrderStep } from "./steps/delete-canceled-order"

export const deleteCanceledOrderWorkflow = createWorkflow(
  "delete-canceled-order",
  function (input: { order_id: string }) {
    const deleted = deleteCanceledOrderStep(input)
    return new WorkflowResponse(deleted)
  }
)
