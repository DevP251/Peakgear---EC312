import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { getCustomerCartStep } from "./steps/get-customer-cart"

export type GetCustomerCartInput = {
  customer_id: string
}

export const getCustomerCartWorkflow = createWorkflow(
  "get-customer-cart",
  function (input: GetCustomerCartInput) {
    const cart = getCustomerCartStep(input)

    return new WorkflowResponse(cart)
  }
)
