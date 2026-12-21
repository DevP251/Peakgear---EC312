import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { getOrderPaymentWorkflow } from "../../../../../workflows/get-order-payment"
import { prepareOrderPaymentWorkflow } from "../../../../../workflows/prepare-order-payment"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }

  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }

  await prepareOrderPaymentWorkflow(req.scope).run({
    input: { order_id: orderId, customer_id: customerId },
  })

  const { result } = await getOrderPaymentWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      customer_id: customerId,
    },
  })

  res.status(200).json(result)
}
