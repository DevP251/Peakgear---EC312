import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cancelOrderWorkflow } from "@medusajs/medusa/core-flows"
import {
  BANK_TRANSFER,
  isPaidStatus,
  isPaymentExpired,
  metadataText,
} from "../lib/order-payment"

type OrderRow = {
  id: string
  status?: string | null
  metadata?: Record<string, unknown> | null
  fulfillments?: { canceled_at?: string | null }[] | null
}

export default async function expireUnpaidBankOrders(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "status", "metadata", "fulfillments.canceled_at"],
    filters: { status: "pending" },
    pagination: { take: 200, skip: 0 },
  })

  const now = Date.now()
  for (const order of (data || []) as OrderRow[]) {
    const metadata = order.metadata || {}
    if (metadataText(metadata, "payment_method") !== BANK_TRANSFER) continue
    if (isPaidStatus(metadata)) continue
    if (!isPaymentExpired(metadata, now)) continue
    const hasOpenFulfillment = (order.fulfillments || []).some((item) => !item.canceled_at)
    if (hasOpenFulfillment) continue

    await cancelOrderWorkflow(container).run({
      input: { order_id: order.id },
    })
  }
}

export const config = {
  name: "expire-unpaid-bank-orders",
  schedule: "* * * * *",
}
