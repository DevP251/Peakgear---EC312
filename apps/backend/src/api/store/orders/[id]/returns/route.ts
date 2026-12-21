import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  createCustomerOrderReturnWorkflow,
  getCustomerOrderReturnStateWorkflow,
} from "../../../../../workflows/customer-order-return"
import type { PostStoreOrderReturnSchema } from "./middlewares"

function customerIdOf(req: AuthenticatedMedusaRequest) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Vui lòng đăng nhập.")
  }
  return customerId
}

function orderIdOf(req: AuthenticatedMedusaRequest) {
  const orderId = req.params.id
  if (!orderId || Array.isArray(orderId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Thiếu mã đơn.")
  }
  return orderId
}

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await getCustomerOrderReturnStateWorkflow(req.scope).run({
    input: {
      order_id: orderIdOf(req),
      customer_id: customerIdOf(req),
    },
  })
  res.status(200).json(result)
}

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreOrderReturnSchema>,
  res: MedusaResponse
) {
  const body = req.validatedBody
  const { result } = await createCustomerOrderReturnWorkflow(req.scope).run({
    input: {
      order_id: orderIdOf(req),
      customer_id: customerIdOf(req),
      items: body.items,
      unused_with_tags: body.unused_with_tags,
      note: body.note,
      refund_bank_name: body.refund_bank_name,
      refund_account_number: body.refund_account_number,
      refund_account_name: body.refund_account_name,
    },
  })
  res.status(200).json(result)
}
