import {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaResponse,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { assertOrderFulfillableWorkflow } from "../../../../../workflows/assert-order-fulfillable"

async function guardPaidBeforeFulfillment(
  req: AuthenticatedMedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction
) {
  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }

  await assertOrderFulfillableWorkflow(req.scope).run({
    input: { order_id: orderId },
  })
  next()
}

export const adminOrderFulfillmentMiddlewares: MiddlewareRoute[] = [
  {
    matcher: "/admin/orders/:id/fulfillments",
    method: "POST",
    middlewares: [guardPaidBeforeFulfillment],
  },
]
