import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { sendOrderRefundedMail } from "../../../../../lib/order-mail"
import { markOrderRefundedWorkflow } from "../../../../../workflows/mark-order-refunded"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }

  const { result } = await markOrderRefundedWorkflow(req.scope).run({
    input: { order_id: orderId },
  })

  if (result.changed) {
    await sendOrderRefundedMail(req.scope, orderId)
  }

  res.status(200).json(result)
}
