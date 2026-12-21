import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"

type CustomerRow = {
  id: string
  email?: string | null
  has_account?: boolean | null
}

export const validateCustomerExistsStep = createStep(
  "validate-customer-exists",
  async (input: { customers: CustomerRow[]; email: string }) => {
    const customer = input.customers.find((row) => row.has_account !== false)
    if (!customer?.id) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "Không tìm thấy tài khoản khách với email này."
      )
    }

    return new StepResponse(customer)
  }
)
