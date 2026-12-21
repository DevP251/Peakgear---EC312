import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { linkCustomerIdentityWorkflow } from "../../../workflows/link-customer-identity"

export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  if (req.auth_context.actor_id) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Tài khoản Google đã gắn với khách hàng."
    )
  }

  const { result } = await linkCustomerIdentityWorkflow(req.scope).run({
    input: {
      auth_identity_id: req.auth_context.auth_identity_id,
    },
  })

  res.status(200).json(result)
}
