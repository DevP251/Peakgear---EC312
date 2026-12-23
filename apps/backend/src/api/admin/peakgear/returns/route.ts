import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  buildReturnQueue,
  countReturnQueue,
  filterReturnQueue,
  parseReturnQueue,
  type AdminReturnOrder,
  type AdminReturnRow,
} from "../../../../lib/admin-returns"
import type { AdminReturnQueueQuerySchema } from "./middlewares"

const RETURN_FIELDS = [
  "id",
  "order_id",
  "order.id",
  "status",
  "created_at",
  "requested_at",
  "received_at",
  "canceled_at",
  "items.quantity",
  "items.received_quantity",
]

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "created_at",
  "status",
  "fulfillment_status",
  "metadata",
  "customer.first_name",
  "customer.last_name",
  "customer.email",
  "shipping_address.first_name",
  "shipping_address.last_name",
]

export async function GET(
  req: AuthenticatedMedusaRequest<unknown, AdminReturnQueueQuerySchema>,
  res: MedusaResponse
) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const queue = parseReturnQueue(req.validatedQuery?.queue)
  const orderId = req.validatedQuery?.order_id

  const { data: returns } = await query.graph({
    entity: "return",
    fields: RETURN_FIELDS,
    pagination: { take: 1000, skip: 0 },
  })

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    pagination: { take: 1000, skip: 0 },
  })

  const rows = buildReturnQueue(
    (returns || []) as AdminReturnRow[],
    (orders || []) as AdminReturnOrder[]
  )

  res.status(200).json({
    counts: countReturnQueue(orderId ? rows.filter((row) => row.order_id === orderId) : rows),
    returns: filterReturnQueue(rows, orderId ? "all" : queue, orderId),
  })
}
