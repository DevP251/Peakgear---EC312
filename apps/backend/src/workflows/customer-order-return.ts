import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  createCustomerOrderReturnStep,
  getCustomerOrderReturnStateStep,
  type CustomerReturnInput,
} from "./steps/customer-order-return"
import { recordReturnRefundAccountStep } from "./steps/record-return-refund-account"

export const getCustomerOrderReturnStateWorkflow = createWorkflow(
  "get-customer-order-return-state",
  function (input: { order_id: string; customer_id: string }) {
    const state = getCustomerOrderReturnStateStep(input)
    return new WorkflowResponse(state)
  }
)

export const createCustomerOrderReturnWorkflow = createWorkflow(
  "create-customer-order-return",
  function (input: CustomerReturnInput) {
    const created = createCustomerOrderReturnStep(input)
    const refundInput = transform({ input }, ({ input }) => ({
      order_id: input.order_id,
      customer_id: input.customer_id,
      refund_bank_name: (input.refund_bank_name || "").trim(),
      refund_account_number: (input.refund_account_number || "").trim(),
      refund_account_name: (input.refund_account_name || "").trim(),
    }))
    recordReturnRefundAccountStep(refundInput)
    return new WorkflowResponse(created)
  }
)
