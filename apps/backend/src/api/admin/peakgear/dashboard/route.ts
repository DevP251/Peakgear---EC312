import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  buildDashboardOverview,
  type DashboardOrder,
  type DashboardReturn,
} from "../../../../lib/admin-dashboard"

const ORDER_FIELDS = [
  "id",
  "display_id",
  "created_at",
  "status",
  "fulfillment_status",
  "fulfillments.packed_at",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "total",
  "metadata",
  "items.title",
  "items.quantity",
  "items.detail.quantity",
  "items.total",
]

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    pagination: { take: 1000, skip: 0 },
  })

  const { data: returns } = await query.graph({
    entity: "return",
    fields: ["id", "status"],
    pagination: { take: 1000, skip: 0 },
  })

  res.status(200).json(
    buildDashboardOverview((orders || []) as DashboardOrder[], (returns || []) as DashboardReturn[])
  )
}
