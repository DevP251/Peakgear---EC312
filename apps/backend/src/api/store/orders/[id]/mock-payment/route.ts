import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { confirmMockPaymentWorkflow } from "../../../../../workflows/confirm-mock-payment"
import type { PostStoreMockPaymentSchema } from "./middlewares"

export async function POST(
  req: MedusaRequest<PostStoreMockPaymentSchema>,
  res: MedusaResponse
) {
  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }

  const { result } = await confirmMockPaymentWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      token: req.validatedBody.token,
    },
  })

  res.status(200).json(result)
}
