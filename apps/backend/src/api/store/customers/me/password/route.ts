import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { changeCustomerPasswordWorkflow } from "../../../../../workflows/change-customer-password"
import type { PostStoreChangePasswordSchema } from "./middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreChangePasswordSchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }

  await changeCustomerPasswordWorkflow(req.scope).run({
    input: {
      customer_id: customerId,
      current_password: req.validatedBody.current_password,
      password: req.validatedBody.password,
    },
  })

  res.status(200).json({ changed: true })
}
