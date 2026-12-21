import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { cancelCustomerOrderWorkflow } from "../../../../../workflows/cancel-customer-order"
import type { PostStoreOrderCancelSchema } from "./middlewares"

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreOrderCancelSchema>,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }

  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }

  const body = req.validatedBody || {}
  const { result } = await cancelCustomerOrderWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      customer_id: customerId,
      refund_bank_name: body.refund_bank_name,
      refund_account_number: body.refund_account_number,
      refund_account_name: body.refund_account_name,
    },
  })

  res.status(200).json(result)
}
