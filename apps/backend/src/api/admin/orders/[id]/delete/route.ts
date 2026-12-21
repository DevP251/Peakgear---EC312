import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { deleteCanceledOrderWorkflow } from "../../../../../workflows/delete-canceled-order"

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }

  const { result } = await deleteCanceledOrderWorkflow(req.scope).run({
    input: { order_id: orderId },
  })

  res.status(200).json(result)
}
