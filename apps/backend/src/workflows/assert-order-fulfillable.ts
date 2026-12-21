import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { assertOrderFulfillableStep } from "./steps/assert-order-fulfillable"

export type AssertOrderFulfillableInput = {
  order_id: string
}

export const assertOrderFulfillableWorkflow = createWorkflow(
  "assert-order-fulfillable",
  function (input: AssertOrderFulfillableInput) {
    const result = assertOrderFulfillableStep(input)
    return new WorkflowResponse(result)
  }
)
