import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getCustomerCartWorkflow } from "../../../../../workflows/get-customer-cart"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }

  const { result } = await getCustomerCartWorkflow(req.scope).run({
    input: { customer_id: customerId },
  })

  res.status(200).json(result)
}
