import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { changeCustomerPasswordStep } from "./steps/change-customer-password"

export type ChangeCustomerPasswordInput = {
  customer_id: string
  current_password: string
  password: string
}

export const changeCustomerPasswordWorkflow = createWorkflow(
  "change-customer-password",
  function (input: ChangeCustomerPasswordInput) {
    const result = changeCustomerPasswordStep(input)
    return new WorkflowResponse(result)
  }
)
